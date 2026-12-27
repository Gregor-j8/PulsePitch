from dataclasses import dataclass
from typing import Optional

from .football_rules import cross_origin_ok, cut_back_origin_ok
from .idea_facts import IdeaEvent, IdeaFacts, name_players
from .resolve import PASS_ACTIONS, build_context, resolve_attack, step_positions
from .rules import PITCH_WIDTH_YARDS, Team
from .schemas import BallPlan, FillStep, FormationPlayer, PlayFill, Run, Target, ZonePlay, ZoneStep
from .zones import Point, yards_from_goal, zone_of

PLACE_ZONES = {"EDGE_OF_BOX": "EDGE_OF_BOX_CENTRE", "PENALTY_SPOT": "PENALTY_SPOT", "SIX_YARD_BOX": "SIX_YARD_BOX",
               "NEAR_POST": "NEAR_POST", "FAR_POST": "FAR_POST", "BOX": "PENALTY_SPOT"}
BOX_ARRIVAL_ZONE = "PENALTY_SPOT"
NEXT_THIRD = {"DEFENSIVE_THIRD": "MIDDLE_THIRD", "MIDDLE_THIRD": "FINAL_THIRD", "FINAL_THIRD": "FINAL_THIRD"}
ACTIONS_NEEDING_PARTNER = PASS_ACTIONS | {"overlap", "underlap", "one_two"}
SUPPORTED_ACTIONS = ACTIONS_NEEDING_PARTNER | {"dribble", "shot"}
MAX_CARRY_FIXES = 4


@dataclass
class SkeletonStep:
    ball: BallPlan
    runs: list[Run]


@dataclass
class Skeleton:
    ball_start_player_id: int
    steps: list[SkeletonStep]


def _zone(zone: str) -> Target:
    return Target(kind="zone", zone=zone, relative_to_id=None, second_player_id=None)


def _relation(kind: str, reference: Optional[int] = None) -> Target:
    return Target(kind=kind, zone=None, relative_to_id=reference, second_player_id=None)


def _ball(action: str, to: Optional[Target] = None, pass_to: Optional[int] = None) -> BallPlan:
    return BallPlan(action=action, to=to, pass_to=pass_to)


def _side(point: Point, team: Team) -> str:
    return "LEFT" if yards_from_goal(point, team)[1] < PITCH_WIDTH_YARDS / 2 else "RIGHT"


def _place_zone(place: str, point: Point, team: Team) -> str:
    return f"BYLINE_{_side(point, team)}" if place == "BYLINE" else PLACE_ZONES[place]


def _single(ids: list[int]) -> Optional[int]:
    return ids[0] if len(ids) == 1 else None


def _arrival(receiver: int, event: IdeaEvent, next_event: Optional[IdeaEvent], start: dict[int, Point],
             team: Team) -> Optional[str]:
    if event.receiver_place:
        return _place_zone(event.receiver_place, start[receiver], team)
    if next_event and next_event.place and _single(next_event.actor_ids) == receiver:
        return _place_zone(next_event.place, start[receiver], team)
    return None


def build_skeleton(facts: IdeaFacts, players: list[FormationPlayer]) -> Optional[Skeleton]:
    if facts.is_empty or any(e.action not in SUPPORTED_ACTIONS for e in facts.events):
        return None
    for event in facts.events:
        if _single(event.actor_ids) is None:
            return None
        if event.action in ACTIONS_NEEDING_PARTNER and _single(event.other_ids) is None:
            return None
    ctx = build_context(players)
    start = {p.id: (p.x, p.y) for p in players}
    team = ctx.team_of[facts.events[0].actor_ids[0]]
    if any(ctx.team_of[pid] is not team for e in facts.events for pid in e.actor_ids + e.other_ids):
        return None

    first = facts.events[0]
    holder: Optional[int] = first.other_ids[0] if first.action in ("overlap", "underlap") else first.actor_ids[0]
    ball_start = holder
    steps: list[SkeletonStep] = []
    for index, event in enumerate(facts.events):
        actor = event.actor_ids[0]
        other = _single(event.other_ids)
        next_event = facts.events[index + 1] if index + 1 < len(facts.events) else None
        if holder is None:
            return None

        if event.action in ("overlap", "underlap"):
            if holder != other:
                return None
            steps.append(SkeletonStep(_ball("pass", pass_to=actor), [Run(player_id=actor, to=_relation("beyond", other))]))
            holder = actor
        elif event.action == "one_two":
            if holder != actor:
                return None
            arrival = _arrival(actor, event, next_event, start, team)
            back_run = _zone(arrival) if arrival else _relation("behind_line")
            steps.append(SkeletonStep(_ball("pass", pass_to=other), []))
            steps.append(SkeletonStep(_ball("pass", pass_to=actor), [Run(player_id=actor, to=back_run)]))
        elif event.action in PASS_ACTIONS:
            if holder != actor:
                return None
            arrival = _arrival(other, event, next_event, start, team)
            if arrival:
                target: Optional[Target] = _zone(arrival)
            elif event.action in ("cross", "cut_back"):
                target = _zone(BOX_ARRIVAL_ZONE)
            elif event.action == "through_ball":
                target = _relation("behind_line")
            else:
                target = None
            runs = [Run(player_id=other, to=target)] if target else []
            steps.append(SkeletonStep(_ball(event.action, pass_to=other), runs))
            holder = other
        elif event.action == "dribble":
            if holder != actor:
                return None
            if event.place:
                zone = _place_zone(event.place, start[actor], team)
            else:
                lane_and_third = zone_of(start[actor], team)
                third = next(t for t in NEXT_THIRD if lane_and_third.endswith(t))
                zone = lane_and_third[: -len(third)] + NEXT_THIRD[third]
            steps.append(SkeletonStep(_ball("dribble", to=_zone(zone)), []))
        else:
            if holder != actor:
                return None
            if event.place:
                zone = _place_zone(event.place, start[actor], team)
                arrived = steps and any(r.player_id == actor and r.to.zone == zone for r in steps[-1].runs)
                if not arrived:
                    steps.append(SkeletonStep(_ball("dribble", to=_zone(zone)), []))
            steps.append(SkeletonStep(_ball("shot"), []))
            holder = None
            if next_event is not None:
                return None

    if ball_start is None:
        return None
    return _add_carries(Skeleton(ball_start, steps), players, team)


def skeleton_holders(skeleton: Skeleton) -> list[Optional[int]]:
    holders: list[Optional[int]] = []
    holder: Optional[int] = skeleton.ball_start_player_id
    for step in skeleton.steps:
        holders.append(holder)
        if step.ball.action in PASS_ACTIONS:
            holder = step.ball.pass_to
        elif step.ball.action == "shot":
            holder = None
    return holders


def skeleton_to_play(skeleton: Skeleton, fill: Optional[PlayFill] = None) -> ZonePlay:
    steps = []
    for index, (step, holder) in enumerate(zip(skeleton.steps, skeleton_holders(skeleton))):
        fill_step = fill.steps[index] if fill and index < len(fill.steps) else None
        fixed = {run.player_id for run in step.runs}
        extra = [run for run in (fill_step.runs if fill_step else []) if run.player_id not in fixed and run.player_id != holder]
        steps.append(ZoneStep(
            duration_ms=fill_step.duration_ms if fill_step else 1,
            description=fill_step.description if fill_step else "",
            plan=fill_step.plan if fill_step else "",
            ball=step.ball,
            runs=step.runs + extra,
        ))
    return ZonePlay(name=fill.name if fill else "", description=fill.description if fill else "",
                    opening="The ball's path was built from the idea.",
                    ball_start_player_id=skeleton.ball_start_player_id, steps=steps)


def _add_carries(skeleton: Skeleton, players: list[FormationPlayer], team: Team) -> Skeleton:
    for _ in range(MAX_CARRY_FIXES):
        resolved, _ = resolve_attack(skeleton_to_play(skeleton), players)
        positions = step_positions(resolved, players)
        carry = None
        for index, (step, holder) in enumerate(zip(skeleton.steps, skeleton_holders(skeleton))):
            if holder is None or step.ball.action not in ("cross", "cut_back"):
                continue
            point = positions[index][0][holder]
            depth, across = yards_from_goal(point, team)
            side = _side(point, team)
            if step.ball.action == "cross" and not cross_origin_ok(depth, across):
                carry = (index, f"{side}_WING_FINAL_THIRD")
            elif step.ball.action == "cut_back" and not cut_back_origin_ok(depth):
                carry = (index, f"BYLINE_{side}")
            if carry:
                break
        if carry is None:
            return skeleton
        skeleton.steps.insert(carry[0], SkeletonStep(_ball("dribble", to=_zone(carry[1])), []))
    return skeleton


def describe_skeleton(skeleton: Skeleton, players: list[FormationPlayer]) -> list[str]:
    verbs = {"pass": "passes to", "cross": "crosses to", "cut_back": "cuts the ball back to",
             "through_ball": "plays a through ball to"}
    lines = []
    for number, (step, holder) in enumerate(zip(skeleton.steps, skeleton_holders(skeleton)), start=1):
        who = name_players([holder], players) if holder is not None else "nobody"
        ball = step.ball
        if ball.action == "dribble":
            action = f"dribbles to {ball.to.zone}"
        elif ball.action in verbs:
            action = f"{verbs[ball.action]} {name_players([ball.pass_to], players)}"
        else:
            action = "shoots" if ball.action == "shot" else "holds the ball"
        fixed = [f"{name_players([r.player_id], players)} runs "
                 + (f"to {r.to.zone}" if r.to.kind == "zone" else
                    "in behind the defensive line" if r.to.kind == "behind_line" else
                    f"{r.to.kind.replace('_', ' ')} {name_players([r.to.relative_to_id], players)}")
                 for r in step.runs]
        lines.append(f"Step {number}: {who} {action}." + (f" Fixed runs: {'; '.join(fixed)}." if fixed else ""))
    return lines
