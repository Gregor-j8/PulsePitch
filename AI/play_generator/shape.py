from typing import Optional

from . import settings
from .rules import MAX_X, MAX_Y, MIN_X, MIN_Y, PITCH_HEIGHT, goal_line_x, group_teams
from .schemas import FormationPlayer, PlayAction, PlayScript

Point = tuple[float, float]
MIN_VISIBLE_SHIFT = 1.0


def _clamp(point: Point) -> Point:
    return min(MAX_X, max(MIN_X, point[0])), min(MAX_Y, max(MIN_Y, point[1]))


def fill_team_shape(script: PlayScript, players: list[FormationPlayer]) -> PlayScript:
    if settings.DEFENDING_SHIFT_TOWARD_BALL is None or settings.ATTACKING_SHIFT_WITH_BALL is None:
        raise ValueError("Set DEFENDING_SHIFT_TOWARD_BALL and ATTACKING_SHIFT_WITH_BALL in AI/play_generator/settings.py")

    teams = group_teams(players)
    team_of = {p.id: team for team in teams for p in team.players}
    goalkeeper_ids = {min(team.players, key=lambda p: p.positionId).id for team in teams}
    positions: dict[int, Point] = {p.id: (p.x, p.y) for p in players}

    filled = script.model_copy(deep=True)
    holder: Optional[int] = filled.ball_start_player_id
    ball: Point = positions[holder]

    for step in filled.steps:
        if holder is None:
            break
        attacking_team = team_of[holder]

        for action in step.actions:
            if action.type in ("move", "dribble"):
                positions[action.player_id] = (action.x, action.y)

        release = next((a for a in step.actions if a.type in ("pass", "shot")), None)
        if release is not None and release.type == "pass":
            holder = release.target_player_id
            ball_end = positions[holder]
        elif release is not None:
            holder = None
            ball_end = (goal_line_x(attacking_team.attacks_left_goal), PITCH_HEIGHT / 2)
        else:
            ball_end = positions[holder]

        ball_dx, ball_dy = ball_end[0] - ball[0], ball_end[1] - ball[1]
        acted = {action.player_id for action in step.actions}
        for player_id, (x, y) in list(positions.items()):
            if player_id in acted or player_id in goalkeeper_ids:
                continue
            if team_of[player_id] is attacking_team:
                target = (x + settings.ATTACKING_SHIFT_WITH_BALL * ball_dx, y + settings.ATTACKING_SHIFT_WITH_BALL * ball_dy)
            else:
                target = (x + settings.DEFENDING_SHIFT_TOWARD_BALL * (ball_end[0] - x),
                          y + settings.DEFENDING_SHIFT_TOWARD_BALL * (ball_end[1] - y))
            target = _clamp(target)
            if abs(target[0] - x) < MIN_VISIBLE_SHIFT and abs(target[1] - y) < MIN_VISIBLE_SHIFT:
                continue
            step.actions.append(PlayAction(type="move", player_id=player_id, x=round(target[0], 1), y=round(target[1], 1)))
            positions[player_id] = target

        ball = ball_end

    return filled
