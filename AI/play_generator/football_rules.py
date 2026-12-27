from typing import Optional

from . import settings
from .resolve import build_context, step_positions
from .schemas import FormationPlayer, PlayScript
from .zones import Point, yards_from_goal, zone_of

PENALTY_AREA_DEPTH_YARDS = 18
PENALTY_AREA_ACROSS_YARDS = (18, 62)
FINAL_THIRD_DEPTH_YARDS = 40


def in_penalty_area(depth: float, across: float) -> bool:
    return depth <= PENALTY_AREA_DEPTH_YARDS and PENALTY_AREA_ACROSS_YARDS[0] <= across <= PENALTY_AREA_ACROSS_YARDS[1]


def cross_origin_ok(depth: float, across: float) -> bool:
    is_wide = across < PENALTY_AREA_ACROSS_YARDS[0] or across > PENALTY_AREA_ACROSS_YARDS[1]
    return depth <= FINAL_THIRD_DEPTH_YARDS and is_wide


def cut_back_origin_ok(depth: float) -> bool:
    return depth <= settings.CUT_BACK_MAX_DEPTH_YARDS


def _cross_problem(label: str, passer: int, receiver: int, passer_at: tuple[float, float],
                   receiver_at: tuple[float, float], zone_names: tuple[str, str]) -> Optional[str]:
    if not cross_origin_ok(*passer_at):
        return (f"{label}: player {passer} crosses from {zone_names[0]}; a cross comes from a wing in the final third, "
                "outside the width of the box, so dribble or pass him out wide first")
    if not in_penalty_area(*receiver_at):
        return (f"{label}: player {passer} crosses to player {receiver}, who ends in {zone_names[1]}; a cross goes into "
                "the box, so give the receiver a run to NEAR_POST, FAR_POST, SIX_YARD_BOX or PENALTY_SPOT in this step")
    return None


def _cut_back_problem(label: str, passer: int, receiver: int, passer_at: tuple[float, float],
                      receiver_at: tuple[float, float], zone_names: tuple[str, str]) -> Optional[str]:
    if not cut_back_origin_ok(passer_at[0]):
        return (f"{label}: player {passer} cuts the ball back from {zone_names[0]}; a cut-back comes from the byline, "
                "so dribble him to BYLINE_LEFT or BYLINE_RIGHT first")
    if not in_penalty_area(*receiver_at) or receiver_at[0] <= passer_at[0]:
        return (f"{label}: player {passer} cuts the ball back to player {receiver} in {zone_names[1]}; a cut-back goes "
                "backwards into the box, so give the receiver a run to PENALTY_SPOT or near the edge of the six-yard box")
    return None


def _through_ball_problem(label: str, passer: int, receiver: int, receiver_runs: bool, receiver_depth: float,
                          last_defender_depth: Optional[float]) -> Optional[str]:
    if not receiver_runs:
        return (f"{label}: player {passer} plays a through ball to player {receiver}, who isn't running; "
                "a through ball goes into a teammate's run, so give him a run behind_line in the same step")
    if last_defender_depth is not None and receiver_depth >= last_defender_depth:
        return (f"{label}: player {passer} plays a through ball to player {receiver}, but he ends in front of the "
                "last defender; give him a run behind_line in the same step")
    return None


def find_pass_shape_problems(script: PlayScript, players: list[FormationPlayer]) -> list[str]:
    ctx = build_context(players)
    problems: list[str] = []
    for step_number, (step, (start, end)) in enumerate(zip(script.steps, step_positions(script, players)), start=1):
        label = f"step {step_number}"
        movers = {a.player_id for a in step.actions if a.type == "move"}
        for action in step.actions:
            if action.type != "pass" or action.pass_kind in (None, "pass") or action.target_player_id not in ctx.team_of:
                continue
            passer, receiver = action.player_id, action.target_player_id
            team = ctx.team_of[passer]
            passer_point: Point = start[passer]
            receiver_point: Point = end[receiver]
            zone_names = (zone_of(passer_point, team), zone_of(receiver_point, team))
            passer_at = yards_from_goal(passer_point, team)
            receiver_at = yards_from_goal(receiver_point, team)
            if action.pass_kind == "cross":
                problem = _cross_problem(label, passer, receiver, passer_at, receiver_at, zone_names)
            elif action.pass_kind == "cut_back":
                problem = _cut_back_problem(label, passer, receiver, passer_at, receiver_at, zone_names)
            else:
                opponents = [pid for pid, other in ctx.team_of.items() if other is not team and pid not in ctx.goalkeeper_ids]
                depths = [yards_from_goal(start[pid], team)[0] for pid in opponents]
                problem = _through_ball_problem(label, passer, receiver, receiver in movers, receiver_at[0],
                                                min(depths) if depths else None)
            if problem:
                problems.append(problem)
    return problems
