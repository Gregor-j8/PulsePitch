import math
from dataclasses import dataclass, field
from typing import Optional, Union

from . import settings
from .schemas import DefensePlan, FormationPlayer, PlayAction, PlayScript, PlayStep, ZonePlay

PITCH_WIDTH = 1000
PITCH_HEIGHT = 700
DRAWN_VIEW_WIDTH_YARDS = 130
PITCH_LENGTH_YARDS = 120
PITCH_WIDTH_YARDS = 80
YARD = PITCH_WIDTH / DRAWN_VIEW_WIDTH_YARDS
GOAL_LINE_LEFT = (PITCH_WIDTH - PITCH_LENGTH_YARDS * YARD) / 2
GOAL_LINE_RIGHT = PITCH_WIDTH - GOAL_LINE_LEFT
TOUCHLINE_TOP = (PITCH_HEIGHT - PITCH_WIDTH_YARDS * YARD) / 2
TOUCHLINE_BOTTOM = PITCH_HEIGHT - TOUCHLINE_TOP
TEAM_ONE_LAST_POSITION_ID = 11
MIN_X, MAX_X = math.ceil(GOAL_LINE_LEFT), math.floor(GOAL_LINE_RIGHT)
MIN_Y, MAX_Y = math.ceil(TOUCHLINE_TOP), math.floor(TOUCHLINE_BOTTOM)
BALL_ACTIONS = {"pass", "dribble", "shot"}


@dataclass
class Team:
    label: str
    players: list[FormationPlayer]
    attacks_left_goal: bool


@dataclass
class RuleProblems:
    hard: list[str] = field(default_factory=list)
    soft: list[str] = field(default_factory=list)

    @property
    def all(self) -> list[str]:
        return self.hard + self.soft


def goal_line_x(attacks_left_goal: bool) -> float:
    return GOAL_LINE_LEFT if attacks_left_goal else GOAL_LINE_RIGHT


def group_teams(players: list[FormationPlayer]) -> list[Team]:
    teams = []
    for label, members in (
        ("Team 1 (our team)", [p for p in players if p.positionId <= TEAM_ONE_LAST_POSITION_ID]),
        ("Team 2 (the opposition)", [p for p in players if p.positionId > TEAM_ONE_LAST_POSITION_ID]),
    ):
        if not members:
            continue
        mean_x = sum(p.x for p in members) / len(members)
        teams.append(Team(label=label, players=members, attacks_left_goal=mean_x > PITCH_WIDTH / 2))
    return teams


def split_attack_and_defense(script: Union[PlayScript, ZonePlay], players: list[FormationPlayer]) -> Optional[tuple[Team, Optional[Team]]]:
    teams = group_teams(players)
    for team in teams:
        if any(p.id == script.ball_start_player_id for p in team.players):
            defending = next((other for other in teams if other is not team), None)
            return team, defending
    return None


def drop_defender_actions(script: Union[PlayScript, ZonePlay], players: list[FormationPlayer]) -> int:
    split = split_attack_and_defense(script, players)
    if split is None:
        return 0
    attacking_ids = {p.id for p in split[0].players}
    dropped = 0
    for step in script.steps:
        if isinstance(script, ZonePlay):
            kept_runs = [run for run in step.runs if run.player_id in attacking_ids]
            dropped += len(step.runs) - len(kept_runs)
            step.runs = kept_runs
        else:
            kept = [action for action in step.actions if action.player_id in attacking_ids]
            dropped += len(step.actions) - len(kept)
            step.actions = kept
    return dropped


def _off_pitch_problem(label: str, player_id: int, x: float, y: float) -> Optional[str]:
    if MIN_X <= x <= MAX_X and MIN_Y <= y <= MAX_Y:
        return None
    return (f"{label}: player {player_id} goes to ({x:.0f}, {y:.0f}), off the pitch; "
            f"keep x between {MIN_X:.0f} and {MAX_X:.0f} and y between {MIN_Y:.0f} and {MAX_Y:.0f}")


def _action_problems(action: PlayAction, player_ids: set[int], label: str) -> list[str]:
    problems = []
    if action.player_id not in player_ids:
        problems.append(f"{label}: unknown player_id {action.player_id}")
    if action.type in ("move", "dribble"):
        if action.x is None or action.y is None:
            problems.append(f"{label}: {action.type} needs x and y")
        elif off_pitch := _off_pitch_problem(label, action.player_id, action.x, action.y):
            problems.append(off_pitch)
    if action.type == "pass":
        if action.target_player_id not in player_ids:
            problems.append(f"{label}: pass needs a valid target_player_id, got {action.target_player_id}")
        elif action.target_player_id == action.player_id:
            problems.append(f"{label}: player {action.player_id} passes to themselves")
    return problems


def _describe_holder(holder: Optional[int]) -> str:
    return f"player {holder} has the ball" if holder is not None else "nobody has the ball"


def _id_list(ids: list[int]) -> str:
    return ", ".join(str(pid) for pid in ids)


def _support_run_problems(step: PlayStep, label: str, holder: Optional[int], team_of: dict[int, str]) -> list[str]:
    if holder is None:
        return []
    attacking_team = team_of[holder]
    teammate_ids = sorted(pid for pid, team in team_of.items() if team == attacking_team and pid != holder)
    runners = {action.player_id for action in step.actions if action.type in ("move", "dribble")} & set(teammate_ids)
    if len(runners) >= settings.MIN_SUPPORT_RUNS:
        return []
    return [f"{label}: only {len(runners)} of player {holder}'s teammates on {attacking_team} make a run; "
            f"at least {settings.MIN_SUPPORT_RUNS} of them (ids {_id_list(teammate_ids)}) must be in runs to support the play"]


def _step_problems(step: PlayStep, label: str, player_ids: set[int], holder: Optional[int],
                   team_of: dict[int, str]) -> tuple[list[str], list[str], Optional[int]]:
    soft_problems = _support_run_problems(step, label, holder, team_of)
    hard_problems: list[str] = []
    if step.duration_ms <= 0:
        hard_problems.append(f"{label}: duration_ms must be positive")

    actions_by_player: dict[int, list[PlayAction]] = {}
    for action in step.actions:
        action_problems = _action_problems(action, player_ids, label)
        if action_problems:
            hard_problems.extend(action_problems)
        else:
            actions_by_player.setdefault(action.player_id, []).append(action)

    release: Optional[PlayAction] = None
    for player_id, actions in actions_by_player.items():
        types = sorted(action.type for action in actions)
        is_carry_then_release = types in (["dribble", "pass"], ["dribble", "shot"])
        if len(actions) > 1 and not is_carry_then_release:
            hard_problems.append(f"{label}: player {player_id} has more than one action ({', '.join(types)}); "
                                 "only the ball holder may combine a dribble with a pass or shot")
            continue

        for action in actions:
            if action.type not in BALL_ACTIONS:
                continue
            if player_id != holder:
                hard_problems.append(f"{label}: player {player_id} can't {action.type}, {_describe_holder(holder)}")
            elif action.type != "dribble":
                release = action

    holder_after = holder
    if release is not None and release.type == "pass":
        if team_of[release.target_player_id] != team_of[release.player_id]:
            hard_problems.append(f"{label}: player {release.player_id} passes to player {release.target_player_id} "
                                 "on the other team; passes must go to a teammate")
        holder_after = release.target_player_id
    elif release is not None:
        holder_after = None

    step.ball_holder_after = holder_after
    return hard_problems, soft_problems, holder_after


def find_rule_problems(script: PlayScript, players: list[FormationPlayer]) -> RuleProblems:
    player_ids = {p.id for p in players}
    if not script.steps:
        return RuleProblems(hard=["the play has no steps"])
    if script.ball_start_player_id not in player_ids:
        return RuleProblems(hard=[f"ball_start_player_id {script.ball_start_player_id} is not a player"])

    team_of = {p.id: team.label for team in group_teams(players) for p in team.players}
    problems = RuleProblems()
    holder: Optional[int] = script.ball_start_player_id
    for step_number, step in enumerate(script.steps, start=1):
        hard, soft, holder = _step_problems(step, f"step {step_number}", player_ids, holder, team_of)
        problems.hard.extend(hard)
        problems.soft.extend(soft)
    return problems


def find_defense_problems(defense: DefensePlan, attack: PlayScript, defending_team: Team) -> RuleProblems:
    problems = RuleProblems()
    if len(defense.steps) != len(attack.steps):
        problems.hard.append(f"the attack has {len(attack.steps)} steps but the defense has {len(defense.steps)}; "
                             "give exactly one defense step per attack step")

    defender_ids = sorted(p.id for p in defending_team.players)
    for step_number, step in enumerate(defense.steps, start=1):
        label = f"step {step_number}"
        moved: set[int] = set()
        for move in step.moves:
            if move.player_id not in defender_ids:
                problems.hard.append(f"{label}: player {move.player_id} isn't on {defending_team.label}; "
                                     f"only move the defenders (ids {_id_list(defender_ids)})")
                continue
            if move.player_id in moved:
                problems.hard.append(f"{label}: player {move.player_id} has more than one move")
            moved.add(move.player_id)
        if len(moved) < settings.MIN_DEFENSIVE_REACTIONS:
            problems.soft.append(f"{label}: only {len(moved)} players on {defending_team.label} react; "
                                 f"at least {settings.MIN_DEFENSIVE_REACTIONS} of them (ids {_id_list(defender_ids)}) "
                                 "must move to press the ball, track a runner or cover")
    return problems
