import math
from dataclasses import dataclass
from typing import Optional

from . import settings
from .rules import PITCH_HEIGHT, PITCH_WIDTH, Team, goal_line_x, group_teams
from .schemas import DefensePlan, FormationPlayer, PlayAction, PlayScript, PlayStep, Target, ZonePlay, ZoneStep
from .zones import LANES, Point, clamp_to_pitch, from_frame, keep_apart, place_around, place_in_zone, to_frame

RELATIONS_NEEDING_TEAMMATE = {"beyond", "near"}
RELATIONS_NEEDING_OPPONENT = {"goal_side_of", "press"}
OFF_BALL_RUNS = {"beyond", "behind_line"}
PASS_ACTIONS = {"pass", "cross", "cut_back", "through_ball"}
RELATION_PASSES = 2
CENTRE_SPOT: Point = (PITCH_WIDTH / 2, PITCH_HEIGHT / 2)


@dataclass
class PitchContext:
    team_of: dict[int, Team]
    goalkeeper_ids: set[int]
    start: dict[int, Point]


def build_context(players: list[FormationPlayer]) -> PitchContext:
    teams = group_teams(players)
    return PitchContext(
        team_of={p.id: team for team in teams for p in team.players},
        goalkeeper_ids={min(team.players, key=lambda p: p.positionId).id for team in teams},
        start={p.id: (p.x, p.y) for p in players},
    )


def _own_goal(team: Team) -> Point:
    return goal_line_x(not team.attacks_left_goal), PITCH_HEIGHT / 2


def _step_toward(origin: Point, toward: Point, distance: float) -> Point:
    dx, dy = toward[0] - origin[0], toward[1] - origin[1]
    length = math.hypot(dx, dy) or 1.0
    return origin[0] + dx / length * distance, origin[1] + dy / length * distance


def target_problems(label: str, mover_id: int, target: Optional[Target], ctx: PitchContext, holder: Optional[int],
                    is_attacker: bool) -> list[str]:
    who = f"{label}: player {mover_id}"
    if target is None:
        return [f"{who} moves but has no \"to\" target"]
    if target.kind == "zone":
        return [] if target.zone is not None else [f"{who} moves to a zone but no zone is named"]
    if target.kind == "behind_line":
        return [] if is_attacker else [f"{who} can't use behind_line; only the attacking team runs in behind"]

    reference = target.relative_to_id
    if reference not in ctx.team_of:
        return [f"{who} uses {target.kind} but relative_to_id {reference} is not a player"]
    if reference == mover_id:
        return [f"{who} uses {target.kind} relative to themselves"]
    same_team = ctx.team_of[reference] is ctx.team_of[mover_id]
    if target.kind in RELATIONS_NEEDING_TEAMMATE and not same_team:
        return [f"{who} is {target.kind} player {reference}, who is on the other team; "
                "beyond and near are for teammates, use goal_side_of or press for opponents"]
    if target.kind in RELATIONS_NEEDING_OPPONENT and same_team:
        return [f"{who} is {target.kind} player {reference}, who is a teammate; "
                "goal_side_of and press are for opponents, use beyond or near for teammates"]
    if target.kind == "press" and reference != holder:
        holder_text = f"player {holder} has the ball" if holder is not None else "nobody has the ball"
        return [f"{who} presses player {reference}, but {holder_text}; only press the ball carrier"]
    if target.kind == "between":
        other = target.second_player_id
        if other not in ctx.team_of or other in (reference, mover_id):
            return [f"{who} uses between but second_player_id {other} must be a different player from relative_to_id and the mover"]
    return []


def _place(mover_id: int, target: Target, end: dict[int, Point], step_start: dict[int, Point], ctx: PitchContext,
           frame_team: Team, ball: Point) -> Point:
    mover_team = ctx.team_of[mover_id]
    others = {pid: point for pid, point in end.items() if pid != mover_id}

    if target.kind == "zone":
        return place_in_zone(target.zone, end[mover_id], frame_team, ball, list(others.values()))

    if target.kind == "behind_line":
        mover_u, mover_v = to_frame(end[mover_id], mover_team)
        last_line = max((to_frame(point, mover_team)[0] for pid, point in others.items()
                         if ctx.team_of[pid] is not mover_team and pid not in ctx.goalkeeper_ids), default=mover_u)
        point = from_frame((last_line + settings.BEYOND_DISTANCE, mover_v), mover_team)
        return keep_apart(point, list(others.values()))

    reference = end[target.relative_to_id]
    exempt = {target.relative_to_id, target.second_player_id}
    if target.kind == "beyond":
        ref_u, ref_v = to_frame(reference, mover_team)
        mover_v = to_frame(step_start[mover_id], mover_team)[1]
        centre_v = PITCH_HEIGHT / 2
        if abs(mover_v - centre_v) > abs(ref_v - centre_v):
            ref_v = mover_v
        elif ref_v < LANES["LEFT_HALF_SPACE"][1]:
            ref_v -= settings.MIN_PLAYER_SPACING
        elif ref_v > LANES["RIGHT_HALF_SPACE"][0]:
            ref_v += settings.MIN_PLAYER_SPACING
        point = from_frame((ref_u + settings.BEYOND_DISTANCE, ref_v), mover_team)
    elif target.kind == "near":
        opponents = [point for pid, point in others.items() if ctx.team_of[pid] is not mover_team]
        nearest = min(opponents, key=lambda p: math.hypot(p[0] - reference[0], p[1] - reference[1]), default=None)
        if nearest is None or nearest == reference:
            point = _step_toward(reference, _own_goal(mover_team), settings.SUPPORT_DISTANCE)
        else:
            away = (2 * reference[0] - nearest[0], 2 * reference[1] - nearest[1])
            point = _step_toward(reference, away, settings.SUPPORT_DISTANCE)
    elif target.kind == "goal_side_of":
        point = _step_toward(reference, _own_goal(mover_team), settings.GOAL_SIDE_DISTANCE)
    elif target.kind == "press":
        point = _step_toward(reference, _own_goal(mover_team), settings.PRESS_DISTANCE)
    else:
        other = end[target.second_player_id]
        midpoint = ((reference[0] + other[0]) / 2, (reference[1] + other[1]) / 2)
        return keep_apart(midpoint, [p for pid, p in others.items() if pid not in exempt])

    return place_around(reference, point, [p for pid, p in others.items() if pid not in exempt])


def _resolve_moves(moves: list[tuple[int, Target]], end: dict[int, Point], ctx: PitchContext, frame_team: Team, ball: Point) -> None:
    step_start = dict(end)
    for mover_id, target in moves:
        if target.kind in ("zone", "behind_line"):
            end[mover_id] = _place(mover_id, target, end, step_start, ctx, frame_team, ball)
    for _ in range(RELATION_PASSES):
        for mover_id, target in moves:
            if target.kind not in ("zone", "behind_line"):
                end[mover_id] = clamp_to_pitch(_place(mover_id, target, end, step_start, ctx, frame_team, ball))


def _ball_problems(label: str, step: ZoneStep, holder: Optional[int], ctx: PitchContext) -> list[str]:
    if holder is None:
        return [f"{label}: nobody has the ball after the shot, so the shot must be the last step"]
    ball = step.ball
    if ball.action == "dribble":
        problems = target_problems(label, holder, ball.to, ctx, holder, is_attacker=True)
        if ball.to is not None and ball.to.kind in OFF_BALL_RUNS:
            problems.append(f"{label}: player {holder} has the ball, but {ball.to.kind} is a run without the ball; "
                            "dribble to a zone, or pass to the runner")
        return problems
    if ball.action in PASS_ACTIONS and ball.pass_to is None:
        return [f"{label}: player {holder} plays a {ball.action} but pass_to is empty; name the teammate who receives it"]
    return []


def _run_problems(label: str, step: ZoneStep, holder: Optional[int], ctx: PitchContext) -> tuple[list[str], list[tuple[int, Target]]]:
    problems: list[str] = []
    valid: list[tuple[int, Target]] = []
    seen: set[int] = set()
    for run in step.runs:
        if run.player_id == holder:
            problems.append(f"{label}: player {holder} has the ball, so he can't be in runs; "
                            "use ball with action dribble to carry it")
            continue
        if run.player_id in seen:
            problems.append(f"{label}: player {run.player_id} has more than one run")
            continue
        seen.add(run.player_id)
        run_problems = target_problems(label, run.player_id, run.to, ctx, holder, is_attacker=True)
        problems.extend(run_problems)
        if not run_problems:
            valid.append((run.player_id, run.to))
    return problems, valid


def resolve_attack(plan: ZonePlay, players: list[FormationPlayer]) -> tuple[PlayScript, list[str]]:
    ctx = build_context(players)
    problems: list[str] = []
    positions = dict(ctx.start)
    holder: Optional[int] = plan.ball_start_player_id if plan.ball_start_player_id in ctx.team_of else None
    frame_team = ctx.team_of[holder] if holder is not None else next(iter(ctx.team_of.values()))
    steps: list[PlayStep] = []

    for step_number, step in enumerate(plan.steps, start=1):
        label = f"step {step_number}"
        end = dict(positions)
        ball = positions[holder] if holder is not None else CENTRE_SPOT
        ball_problems = _ball_problems(label, step, holder, ctx)
        run_problems, moves = _run_problems(label, step, holder, ctx)
        problems.extend(ball_problems + run_problems)
        dribbles = holder is not None and step.ball.action == "dribble" and not ball_problems
        if dribbles:
            moves.insert(0, (holder, step.ball.to))
        _resolve_moves(moves, end, ctx, frame_team, ball)

        actions = [PlayAction(type="dribble" if mover_id == holder else "move", player_id=mover_id,
                              x=round(end[mover_id][0], 1), y=round(end[mover_id][1], 1))
                   for mover_id, _ in moves]
        holder_after = holder
        if holder is not None and step.ball.action in PASS_ACTIONS and step.ball.pass_to is not None:
            actions.append(PlayAction(type="pass", player_id=holder, target_player_id=step.ball.pass_to,
                                      pass_kind=step.ball.action))
            holder_after = step.ball.pass_to
        elif holder is not None and step.ball.action == "shot":
            actions.append(PlayAction(type="shot", player_id=holder))
            holder_after = None
        steps.append(PlayStep(duration_ms=step.duration_ms, description=step.description, support_runs=step.plan,
                              actions=actions, ball_holder_after=holder_after))
        holder = holder_after
        positions = end

    script = PlayScript(name=plan.name, description=plan.description, ball_start_player_id=plan.ball_start_player_id, steps=steps)
    return script, problems


def resolve_defense(defense: DefensePlan, attack: PlayScript, players: list[FormationPlayer],
                    attacking_team: Team) -> tuple[list[list[PlayAction]], list[str]]:
    ctx = build_context(players)
    problems: list[str] = []
    positions = dict(ctx.start)
    holder: Optional[int] = attack.ball_start_player_id
    moves_per_step: list[list[PlayAction]] = []

    for step_number, (attack_step, defense_step) in enumerate(zip(attack.steps, defense.steps), start=1):
        label = f"step {step_number}"
        end = dict(positions)
        for action in attack_step.actions:
            if action.type in ("move", "dribble") and action.x is not None and action.y is not None:
                end[action.player_id] = (action.x, action.y)
        ball = positions[holder] if holder is not None else CENTRE_SPOT

        valid_moves: list[tuple[int, Target]] = []
        seen: set[int] = set()
        for move in defense_step.moves:
            if move.player_id not in ctx.team_of or ctx.team_of[move.player_id] is attacking_team or move.player_id in seen:
                continue
            seen.add(move.player_id)
            move_problems = target_problems(label, move.player_id, move.to, ctx, holder, is_attacker=False)
            problems.extend(move_problems)
            if not move_problems:
                valid_moves.append((move.player_id, move.to))
        _resolve_moves(valid_moves, end, ctx, attacking_team, ball)

        moves_per_step.append([
            PlayAction(type="move", player_id=mover_id, x=round(end[mover_id][0], 1), y=round(end[mover_id][1], 1))
            for mover_id, _ in valid_moves
        ])
        holder = attack_step.ball_holder_after
        positions = end

    return moves_per_step, problems


def step_positions(script: PlayScript, players: list[FormationPlayer]) -> list[tuple[dict[int, Point], dict[int, Point]]]:
    positions = {p.id: (p.x, p.y) for p in players}
    per_step = []
    for step in script.steps:
        end = dict(positions)
        for action in step.actions:
            if action.type in ("move", "dribble") and action.x is not None and action.y is not None:
                end[action.player_id] = (action.x, action.y)
        per_step.append((positions, end))
        positions = end
    return per_step
