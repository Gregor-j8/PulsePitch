import json
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Callable, Optional, TypeVar

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ValidationError

from . import settings
from .football_rules import find_pass_shape_problems
from .idea_check import check_against_idea
from .idea_facts import IdeaFacts, describe_facts, extract_idea_facts, facts_from_extraction
from .prompt import (DEFENSE_SYSTEM_PROMPT, EXTRACT_SYSTEM_PROMPT, FILL_SYSTEM_PROMPT, SYSTEM_PROMPT,
                     build_defense_prompt, build_defense_repair_prompt, build_extract_prompt, build_fill_prompt,
                     build_fill_repair_prompt, build_repair_prompt, build_user_prompt)
from .resolve import resolve_attack, resolve_defense
from .rules import (RuleProblems, Team, drop_defender_actions, find_defense_problems, find_rule_problems, group_teams,
                    split_attack_and_defense)
from .schemas import (DefensePlan, ExtractedIdea, GeneratePlayRequest, GeneratePlayResponse, PlayAction, PlayFill,
                      PlayScript, ZonePlay)
from .skeleton import Skeleton, build_skeleton, describe_skeleton, skeleton_to_play
from .shape import fill_team_shape

router = APIRouter()
Answer = TypeVar("Answer", bound=BaseModel)
Processed = TypeVar("Processed")
PLAYER_ID_FIELDS = {"player_id", "target_player_id", "pass_to", "relative_to_id", "second_player_id",
                    "ball_start_player_id", "actor_id", "other_player_id"}
PLACEMENT_SETTINGS = ("MAX_OUTPUT_TOKENS", "BEYOND_DISTANCE", "SUPPORT_DISTANCE", "GOAL_SIDE_DISTANCE", "PRESS_DISTANCE",
                      "MIN_PLAYER_SPACING", "ZONE_CENTER_PULL", "CUT_BACK_MAX_DEPTH_YARDS", "PLACE_TOLERANCE_YARDS")


@dataclass
class PlayResult:
    plan: ZonePlay
    attack: PlayScript
    attack_problems: RuleProblems
    attempts: int
    defense_moves: Optional[list[list[PlayAction]]] = None
    defense_problems: RuleProblems = field(default_factory=RuleProblems)
    defense_attempts: int = 0
    facts: IdeaFacts = field(default_factory=IdeaFacts)
    ball_path_from_idea: bool = False


def _restrict_player_ids(node: Any, player_ids: list[int]) -> None:
    if isinstance(node, dict):
        for key, value in node.get("properties", {}).items():
            if key in PLAYER_ID_FIELDS:
                for option in value.get("anyOf", [value]):
                    if option.get("type") == "integer":
                        option["enum"] = player_ids
        for value in node.values():
            _restrict_player_ids(value, player_ids)
    elif isinstance(node, list):
        for value in node:
            _restrict_player_ids(value, player_ids)


def _answer_schema(answer_type: type[BaseModel], player_ids: list[int]) -> dict:
    schema = answer_type.model_json_schema()
    _restrict_player_ids(schema, player_ids)
    return schema


def _request_structured(messages: list[dict], answer_type: type[Answer], schema: dict) -> tuple[Answer, str]:
    body = {
        "model": settings.MODEL,
        "stream": False,
        "format": schema,
        "options": {"temperature": settings.TEMPERATURE, "num_ctx": settings.NUM_CTX, "num_predict": settings.MAX_OUTPUT_TOKENS},
        "messages": messages,
    }
    ollama_request = urllib.request.Request(
        f"{settings.OLLAMA_URL}/api/chat",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(ollama_request, timeout=settings.REQUEST_TIMEOUT_SECONDS) as response:
        payload = json.load(response)
    raw_answer = payload["message"]["content"]
    return answer_type.model_validate_json(raw_answer), raw_answer


def _generate_until_valid(messages: list[dict], answer_type: type[Answer], schema: dict,
                          check: Callable[[Answer], tuple[Processed, RuleProblems]],
                          build_repair: Callable[[list[str]], str]) -> tuple[Answer, Processed, RuleProblems, int]:
    attempts = 0
    latest_without_hard_problems: Optional[tuple[Answer, Processed, RuleProblems]] = None
    while True:
        attempts += 1
        try:
            answer, raw_answer = _request_structured(messages, answer_type, schema)
        except ValidationError:
            if attempts > settings.MAX_REPAIR_RETRIES:
                if latest_without_hard_problems is not None:
                    return *latest_without_hard_problems, attempts
                raise
            continue
        processed, problems = check(answer)
        if not problems.hard:
            latest_without_hard_problems = (answer, processed, problems)
        if not problems.all:
            return answer, processed, problems, attempts
        if attempts > settings.MAX_REPAIR_RETRIES:
            if latest_without_hard_problems is not None:
                return *latest_without_hard_problems, attempts
            return answer, processed, problems, attempts
        messages.append({"role": "assistant", "content": raw_answer})
        messages.append({"role": "user", "content": build_repair(problems.all)})


def _read_idea(request: GeneratePlayRequest, teams: list[Team], player_ids: list[int]) -> IdeaFacts:
    facts = extract_idea_facts(request.idea, request.players)
    if not facts.is_empty:
        return facts
    messages = [
        {"role": "system", "content": EXTRACT_SYSTEM_PROMPT},
        {"role": "user", "content": build_extract_prompt(request, teams)},
    ]
    try:
        answer, _ = _request_structured(messages, ExtractedIdea, _answer_schema(ExtractedIdea, player_ids))
    except ValidationError:
        return facts
    return facts_from_extraction(answer, request.players)


def _check_attack(plan: ZonePlay, request: GeneratePlayRequest, facts: IdeaFacts) -> tuple[PlayScript, RuleProblems]:
    drop_defender_actions(plan, request.players)
    resolved, placement_problems = resolve_attack(plan, request.players)
    problems = find_rule_problems(resolved, request.players)
    pass_shape_problems = find_pass_shape_problems(resolved, request.players)
    idea_problems = check_against_idea(facts, plan, resolved, request.players)
    if request.previous_plan is not None or facts.source == "ai":
        idea_problems = RuleProblems(soft=idea_problems.all)
    return resolved, RuleProblems(hard=placement_problems + problems.hard + pass_shape_problems + idea_problems.hard,
                                  soft=problems.soft + idea_problems.soft)


def _generate_from_skeleton(request: GeneratePlayRequest, teams: list[Team], player_ids: list[int], facts: IdeaFacts,
                            skeleton: Skeleton) -> tuple[ZonePlay, PlayScript, RuleProblems, int]:
    step_count = len(skeleton.steps)

    def check(fill: PlayFill) -> tuple[tuple[ZonePlay, PlayScript], RuleProblems]:
        plan = skeleton_to_play(skeleton, fill)
        resolved, problems = _check_attack(plan, request, facts)
        if len(fill.steps) != step_count:
            problems.hard.append(f"you wrote {len(fill.steps)} steps but the ball's path has {step_count}; "
                                 f"write exactly {step_count}")
        return (plan, resolved), problems

    schema = _answer_schema(PlayFill, player_ids)
    schema["properties"]["steps"]["minItems"] = step_count
    schema["properties"]["steps"]["maxItems"] = step_count
    messages = [
        {"role": "system", "content": FILL_SYSTEM_PROMPT},
        {"role": "user", "content": build_fill_prompt(request, teams, describe_skeleton(skeleton, request.players))},
    ]
    _, (plan, resolved), problems, attempts = _generate_until_valid(messages, PlayFill, schema, check,
                                                                    build_fill_repair_prompt)
    return plan, resolved, problems, attempts


def _generate_attack(request: GeneratePlayRequest, teams: list[Team], player_ids: list[int],
                     facts: IdeaFacts) -> tuple[ZonePlay, PlayScript, RuleProblems, int]:
    previous_plan = None
    if request.previous_plan is not None:
        previous_plan = request.previous_plan.model_copy(deep=True)
        drop_defender_actions(previous_plan, request.players)

    def check(plan: ZonePlay) -> tuple[PlayScript, RuleProblems]:
        return _check_attack(plan, request, facts)

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": build_user_prompt(request, teams, previous_plan, describe_facts(facts, request.players),
                                                     idea_lines_are_guess=facts.source == "ai")},
    ]
    return _generate_until_valid(messages, ZonePlay, _answer_schema(ZonePlay, player_ids), check, build_repair_prompt)


def _generate_defense(request: GeneratePlayRequest, teams: list[Team], plan: ZonePlay, attack: PlayScript,
                      attacking_team: Team, defending_team: Team,
                      player_ids: list[int]) -> tuple[list[list[PlayAction]], RuleProblems, int]:
    def check(defense: DefensePlan) -> tuple[list[list[PlayAction]], RuleProblems]:
        problems = find_defense_problems(defense, attack, defending_team)
        moves, placement_problems = resolve_defense(defense, attack, request.players, attacking_team)
        return moves, RuleProblems(hard=problems.hard + placement_problems, soft=problems.soft)

    messages = [
        {"role": "system", "content": DEFENSE_SYSTEM_PROMPT},
        {"role": "user", "content": build_defense_prompt(request, teams, plan, attack, attacking_team, defending_team)},
    ]
    _, moves, problems, attempts = _generate_until_valid(messages, DefensePlan, _answer_schema(DefensePlan, player_ids),
                                                         check, build_defense_repair_prompt)
    return moves, problems, attempts


def build_play(request: GeneratePlayRequest) -> PlayResult:
    teams = group_teams(request.players)
    player_ids = sorted(p.id for p in request.players)
    facts = _read_idea(request, teams, player_ids)
    skeleton = (build_skeleton(facts, request.players)
                if request.previous_plan is None and facts.source == "keywords" else None)
    if skeleton is not None:
        plan, attack, attack_problems, attempts = _generate_from_skeleton(request, teams, player_ids, facts, skeleton)
    else:
        plan, attack, attack_problems, attempts = _generate_attack(request, teams, player_ids, facts)
    result = PlayResult(plan=plan, attack=attack, attack_problems=attack_problems, attempts=attempts, facts=facts,
                        ball_path_from_idea=skeleton is not None)
    if attack_problems.hard:
        return result

    attacking_team, defending_team = split_attack_and_defense(attack, request.players)
    if defending_team is not None:
        result.defense_moves, result.defense_problems, result.defense_attempts = _generate_defense(
            request, teams, plan, attack, attacking_team, defending_team, player_ids)
    return result


def merge_defense(attack: PlayScript, defense_moves: Optional[list[list[PlayAction]]]) -> PlayScript:
    merged = attack.model_copy(deep=True)
    if defense_moves is None:
        return merged
    for step, moves in zip(merged.steps, defense_moves):
        step.actions.extend(move.model_copy() for move in moves)
    return merged


def usable_defense(result: PlayResult) -> Optional[list[list[PlayAction]]]:
    return None if result.defense_problems.hard else result.defense_moves


def auto_filled_notes(result: PlayResult) -> list[str]:
    notes = list(result.attack_problems.soft)
    if result.defense_problems.hard:
        notes.append(f"The defense AI's plan still broke the rules after {result.defense_attempts} tries, "
                     "so the team-shape fill moved all the defenders")
    else:
        notes.extend(result.defense_problems.soft)
    return notes


@router.post("/generate_play", response_model=GeneratePlayResponse)
def generate_play(request: GeneratePlayRequest) -> GeneratePlayResponse:
    if settings.TEMPERATURE is None or settings.NUM_CTX is None or settings.MAX_REPAIR_RETRIES is None:
        raise HTTPException(500, detail={"message": "Set TEMPERATURE, NUM_CTX and MAX_REPAIR_RETRIES in AI/play_generator/settings.py"})
    missing = [name for name in PLACEMENT_SETTINGS if getattr(settings, name, None) is None]
    if missing:
        raise HTTPException(500, detail={"message": f"Set {', '.join(missing)} in AI/play_generator/settings.py"})
    if not request.players:
        raise HTTPException(400, detail={"message": "The formation has no players"})

    try:
        result = build_play(request)
    except TimeoutError:
        raise HTTPException(504, detail={"message": f"Ollama took longer than {settings.REQUEST_TIMEOUT_SECONDS}s"})
    except urllib.error.URLError as error:
        raise HTTPException(502, detail={"message": f"Could not reach Ollama at {settings.OLLAMA_URL}: {error.reason}"})
    except ValidationError as error:
        raise HTTPException(502, detail={"message": "The model's answer did not match the play format", "problems": [str(error)]})

    if result.attack_problems.hard:
        raise HTTPException(422, detail={
            "message": f"The model's play still broke the rules after {result.attempts} tries. Try again or reword the idea.",
            "problems": result.attack_problems.all,
            "script": result.attack.model_dump(),
        })

    return GeneratePlayResponse(
        script=fill_team_shape(merge_defense(result.attack, usable_defense(result)), request.players),
        plan=result.plan,
        attempts=result.attempts,
        defense_attempts=result.defense_attempts,
        auto_filled=auto_filled_notes(result),
        understood=describe_facts(result.facts, request.players, with_ids=False),
        ball_path_from_idea=result.ball_path_from_idea,
    )
