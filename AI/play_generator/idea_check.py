from dataclasses import dataclass
from typing import Optional

from . import settings
from .football_rules import PENALTY_AREA_ACROSS_YARDS, PENALTY_AREA_DEPTH_YARDS
from .idea_facts import PLACE_TEXT, IdeaEvent, IdeaFacts, describe_event, name_players
from .resolve import PASS_ACTIONS, build_context, step_positions
from .rules import RuleProblems, Team
from .schemas import FormationPlayer, PlayScript, ZonePlay
from .zones import GOAL_LINE_RIGHT, TOUCHLINE_TOP, YARD, Point, Rect, to_frame, zone_of, zone_rect

PLACE_ZONES = {
    "EDGE_OF_BOX": ["EDGE_OF_BOX_LEFT", "EDGE_OF_BOX_CENTRE", "EDGE_OF_BOX_RIGHT"],
    "PENALTY_SPOT": ["PENALTY_SPOT"],
    "SIX_YARD_BOX": ["SIX_YARD_BOX"],
    "NEAR_POST": ["NEAR_POST", "FAR_POST"],
    "FAR_POST": ["NEAR_POST", "FAR_POST"],
    "BYLINE": ["BYLINE_LEFT", "BYLINE_RIGHT"],
}
EQUIVALENT_ACTIONS = {"pass": PASS_ACTIONS, "underlap": {"overlap"}}
FIX_HINTS = {
    "overlap": "put {actor} in runs with beyond {other}, then pass him the ball in the same or the next step",
    "underlap": "put {actor} in runs with beyond {other}, then pass him the ball in the same or the next step",
    "one_two": "{actor} passes to {other}; in the next step {actor} runs while {other} passes straight back to him",
    "third_man": "pass to a teammate, then in the next step {actor} runs while that teammate passes on to him",
    "dribble": "give {actor} the ball and a dribble",
    "pass": "when {actor} has the ball, pass to {other}",
    "cross": "when {actor} has the ball, use ball action cross with pass_to {other}",
    "cut_back": "when {actor} has the ball, use ball action cut_back with pass_to {other}",
    "through_ball": "when {actor} has the ball, use ball action through_ball with pass_to {other}",
    "shot": "get the ball to {actor} and end with his shot",
}


@dataclass
class PlayEvent:
    step: int
    action: str
    actor: int
    other: Optional[int]
    point: Point
    receiver_point: Optional[Point] = None


def _penalty_area_rect() -> Rect:
    return (GOAL_LINE_RIGHT - PENALTY_AREA_DEPTH_YARDS * YARD, GOAL_LINE_RIGHT,
            TOUCHLINE_TOP + PENALTY_AREA_ACROSS_YARDS[0] * YARD, TOUCHLINE_TOP + PENALTY_AREA_ACROSS_YARDS[1] * YARD)


def in_place(point: Point, place: str, team: Team) -> bool:
    u, v = to_frame(point, team)
    tolerance = settings.PLACE_TOLERANCE_YARDS * YARD
    if place == "BOX":
        rects = [_penalty_area_rect()]
    else:
        rects = [zone_rect(zone, ball_v) for zone in PLACE_ZONES[place] for ball_v in (0, 700)]
    return any(u0 - tolerance <= u <= u1 + tolerance and v0 - tolerance <= v <= v1 + tolerance
               for u0, u1, v0, v1 in rects)


def play_events(plan: ZonePlay, script: PlayScript, players: list[FormationPlayer]) -> list[PlayEvent]:
    positions = step_positions(script, players)
    ball_events: list[PlayEvent] = []
    run_events: list[PlayEvent] = []
    holder: Optional[int] = script.ball_start_player_id
    receivers_by_step: dict[int, set[int]] = {}
    for index, (step, resolved_step) in enumerate(zip(plan.steps, script.steps)):
        start, end = positions[index]
        action = step.ball.action
        if holder is not None and action != "hold":
            if action == "dribble":
                ball_events.append(PlayEvent(index, "dribble", holder, None, end[holder]))
            elif action in PASS_ACTIONS and step.ball.pass_to is not None:
                ball_events.append(PlayEvent(index, action, holder, step.ball.pass_to, start[holder], end[step.ball.pass_to]))
                receivers_by_step.setdefault(index, set()).add(step.ball.pass_to)
            elif action == "shot":
                ball_events.append(PlayEvent(index, "shot", holder, None, start[holder]))
        for run in step.runs:
            if run.to.kind == "beyond" and run.to.relative_to_id is not None:
                run_events.append(PlayEvent(index, "overlap", run.player_id, run.to.relative_to_id, end[run.player_id]))
        holder = resolved_step.ball_holder_after

    events = [e for e in run_events
              if e.actor in receivers_by_step.get(e.step, set()) | receivers_by_step.get(e.step + 1, set())]
    passes = [e for e in ball_events if e.action in PASS_ACTIONS]
    for first, second in zip(passes, passes[1:]):
        if first.other == second.actor:
            if second.other == first.actor:
                events.append(PlayEvent(first.step, "one_two", first.actor, first.other, first.point))
            else:
                events.append(PlayEvent(second.step, "third_man", second.other, first.other, second.point))
    ordered = [(e.step, 0, e) for e in events] + [(e.step, 1, e) for e in ball_events]
    return [e for _, _, e in sorted(ordered, key=lambda item: (item[0], item[1]))]


def _matches(idea: IdeaEvent, event: PlayEvent) -> bool:
    actions = EQUIVALENT_ACTIONS.get(idea.action, {idea.action})
    return (event.action in actions
            and (not idea.actor_ids or event.actor in idea.actor_ids)
            and (not idea.other_ids or event.other in idea.other_ids))


def _hint(idea: IdeaEvent, players: list[FormationPlayer]) -> str:
    return FIX_HINTS[idea.action].format(actor=name_players(idea.actor_ids, players),
                                         other=name_players(idea.other_ids, players))


def check_against_idea(facts: IdeaFacts, plan: ZonePlay, script: PlayScript,
                       players: list[FormationPlayer]) -> RuleProblems:
    problems = RuleProblems()
    if facts.is_empty or not script.steps:
        return problems
    ctx = build_context(players)
    attacking_team = ctx.team_of.get(script.ball_start_player_id)
    if attacking_team is None:
        return problems
    events = play_events(plan, script, players)
    final_holder = script.steps[-1].ball_holder_after

    next_index = 0
    for idea in facts.events:
        candidates = [(i, e) for i, e in enumerate(events) if i >= next_index and _matches(idea, e)]
        passer_ok = [(i, e) for i, e in candidates if idea.place is None or in_place(e.point, idea.place, attacking_team)]
        in_right_place = [(i, e) for i, e in passer_ok if idea.receiver_place is None
                          or (e.receiver_point is not None and in_place(e.receiver_point, idea.receiver_place, attacking_team))]
        if in_right_place:
            next_index = in_right_place[0][0] + 1
        elif passer_ok:
            next_index = passer_ok[0][0] + 1
            event = passer_ok[0][1]
            where = zone_of(event.receiver_point, attacking_team) if event.receiver_point else "the wrong place"
            receiver = name_players([event.other], players)
            problems.hard.append(f"the idea says {describe_event(idea, players)}, but {receiver} ends that step in {where}; "
                                 f"in that step, give {receiver} a run that ends {PLACE_TEXT[idea.receiver_place]}")
        elif candidates:
            next_index = candidates[0][0] + 1
            where = zone_of(candidates[0][1].point, attacking_team)
            problems.hard.append(f"the idea says {describe_event(idea, players)}, but in the play he is in {where}; "
                                 f"move him {PLACE_TEXT[idea.place]} with a run or dribble before that")
        elif idea.action == "shot" and final_holder is not None and final_holder in idea.actor_ids:
            problems.hard.append(f"the play ends after step {len(script.steps)} with {name_players([final_holder], players)} "
                                 f"holding the ball, but the idea says he shoots; add step {len(script.steps) + 1} "
                                 "where his ball action is shot")
        else:
            problems.hard.append(f"the idea says {describe_event(idea, players)}, but the play doesn't do that "
                                 f"in that order; {_hint(idea, players)}")

    involved = {e.actor for e in events} | {e.other for e in events} | {run.player_id for s in plan.steps for run in s.runs}
    for mention in facts.mentions:
        attackers = [pid for pid in mention.player_ids if ctx.team_of.get(pid) is attacking_team]
        if attackers and not involved.intersection(attackers):
            problems.soft.append(f"the idea mentions the {mention.phrase} ({name_players(attackers, players)}), "
                                 "but he takes no part in the play")
    return problems
