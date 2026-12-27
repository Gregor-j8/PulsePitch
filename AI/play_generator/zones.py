import math
from typing import get_args

from . import settings
from .rules import (GOAL_LINE_LEFT, GOAL_LINE_RIGHT, MAX_X, MAX_Y, MIN_X, MIN_Y, PITCH_HEIGHT, PITCH_LENGTH_YARDS,
                    PITCH_WIDTH, PITCH_WIDTH_YARDS, TOUCHLINE_TOP, YARD, Team)
from .schemas import ZoneName

Point = tuple[float, float]
Rect = tuple[float, float, float, float]

LANE_NAMES = ("LEFT_WING", "LEFT_HALF_SPACE", "CENTRE", "RIGHT_HALF_SPACE", "RIGHT_WING")
THIRD_NAMES = ("DEFENSIVE_THIRD", "MIDDLE_THIRD", "FINAL_THIRD")
LANE_WIDTH_YARDS = PITCH_WIDTH_YARDS / len(LANE_NAMES)
THIRD_LENGTH_YARDS = PITCH_LENGTH_YARDS / len(THIRD_NAMES)
LANES = {
    name: (TOUCHLINE_TOP + i * LANE_WIDTH_YARDS * YARD, TOUCHLINE_TOP + (i + 1) * LANE_WIDTH_YARDS * YARD)
    for i, name in enumerate(LANE_NAMES)
}
THIRDS = {
    name: (GOAL_LINE_LEFT + i * THIRD_LENGTH_YARDS * YARD, GOAL_LINE_LEFT + (i + 1) * THIRD_LENGTH_YARDS * YARD)
    for i, name in enumerate(THIRD_NAMES)
}


def _near_goal(nearest_yards: float, farthest_yards: float, left_yards: float, right_yards: float) -> Rect:
    return (GOAL_LINE_RIGHT - farthest_yards * YARD, GOAL_LINE_RIGHT - nearest_yards * YARD,
            TOUCHLINE_TOP + left_yards * YARD, TOUCHLINE_TOP + right_yards * YARD)


SPOTS: dict[str, Rect] = {
    "EDGE_OF_BOX_LEFT": _near_goal(19, 23, 20, 30),
    "EDGE_OF_BOX_CENTRE": _near_goal(19, 23, 34, 46),
    "EDGE_OF_BOX_RIGHT": _near_goal(19, 23, 50, 60),
    "PENALTY_SPOT": _near_goal(11, 13, 38, 42),
    "SIX_YARD_BOX": _near_goal(3, 6, 32, 48),
    "BYLINE_LEFT": _near_goal(1, 4, 19, 29),
    "BYLINE_RIGHT": _near_goal(1, 4, 51, 61),
}
LEFT_POST_YARDS, RIGHT_POST_YARDS = 34, 46
POST_ZONE_HALF_WIDTH_YARDS = 3
NEAR_POST_DEPTH_YARDS = (3, 7)
FAR_POST_DEPTH_YARDS = (4, 8)
SPACING_SEARCH_STEPS = 5
ORBIT_SEARCH_DEGREES = (15, 30, 45, 60, 75, 90)

GRID_ZONES: dict[str, Rect] = {
    f"{lane}_{third}": (u0, u1, v0, v1)
    for third, (u0, u1) in THIRDS.items()
    for lane, (v0, v1) in LANES.items()
}
assert set(GRID_ZONES) | set(SPOTS) | {"NEAR_POST", "FAR_POST"} == set(get_args(ZoneName))


def to_frame(point: Point, team: Team) -> Point:
    if team.attacks_left_goal:
        return PITCH_WIDTH - point[0], PITCH_HEIGHT - point[1]
    return point


def from_frame(point: Point, team: Team) -> Point:
    return to_frame(point, team)


def clamp_to_pitch(point: Point) -> Point:
    return min(MAX_X, max(MIN_X, point[0])), min(MAX_Y, max(MIN_Y, point[1]))


def zone_of(point: Point, team: Team) -> str:
    u, v = to_frame(point, team)
    third = next(name for name, (u0, u1) in THIRDS.items() if u <= u1 or name == "FINAL_THIRD")
    lane = next(name for name, (v0, v1) in LANES.items() if v <= v1 or name == "RIGHT_WING")
    return f"{lane}_{third}"


def zone_rect(zone: str, ball_v: float) -> Rect:
    if zone in GRID_ZONES:
        return GRID_ZONES[zone]
    if zone in SPOTS:
        return SPOTS[zone]
    ball_on_right = ball_v > PITCH_HEIGHT / 2
    near_post = RIGHT_POST_YARDS if ball_on_right else LEFT_POST_YARDS
    far_post = LEFT_POST_YARDS if ball_on_right else RIGHT_POST_YARDS
    post, (nearest, farthest) = (near_post, NEAR_POST_DEPTH_YARDS) if zone == "NEAR_POST" else (far_post, FAR_POST_DEPTH_YARDS)
    return _near_goal(nearest, farthest, post - POST_ZONE_HALF_WIDTH_YARDS, post + POST_ZONE_HALF_WIDTH_YARDS)


def _distance(a: Point, b: Point) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _is_clear(point: Point, occupied: list[Point]) -> bool:
    return all(_distance(point, other) >= settings.MIN_PLAYER_SPACING for other in occupied)


def place_in_zone(zone: str, mover: Point, frame_team: Team, ball: Point, occupied: list[Point]) -> Point:
    u0, u1, v0, v1 = zone_rect(zone, to_frame(ball, frame_team)[1])
    mover_u, mover_v = to_frame(mover, frame_team)
    nearest = (min(u1, max(u0, mover_u)), min(v1, max(v0, mover_v)))
    centre = ((u0 + u1) / 2, (v0 + v1) / 2)
    pull = settings.ZONE_CENTER_PULL
    preferred = (nearest[0] + pull * (centre[0] - nearest[0]), nearest[1] + pull * (centre[1] - nearest[1]))

    occupied_in_frame = [to_frame(point, frame_team) for point in occupied]
    candidates = [
        (u0 + (u1 - u0) * i / (SPACING_SEARCH_STEPS - 1), v0 + (v1 - v0) * j / (SPACING_SEARCH_STEPS - 1))
        for i in range(SPACING_SEARCH_STEPS)
        for j in range(SPACING_SEARCH_STEPS)
    ]
    candidates.sort(key=lambda candidate: _distance(candidate, preferred))
    chosen = next((c for c in [preferred, *candidates] if _is_clear(c, occupied_in_frame)), preferred)
    return clamp_to_pitch(from_frame(chosen, frame_team))


def keep_apart(point: Point, occupied: list[Point]) -> Point:
    for other in occupied:
        gap = _distance(point, other)
        if 0 < gap < settings.MIN_PLAYER_SPACING:
            scale = settings.MIN_PLAYER_SPACING / gap
            point = (other[0] + (point[0] - other[0]) * scale, other[1] + (point[1] - other[1]) * scale)
    return clamp_to_pitch(point)


def place_around(reference: Point, preferred: Point, occupied: list[Point]) -> Point:
    radius = _distance(reference, preferred)
    if radius == 0:
        return keep_apart(preferred, occupied)
    base_angle = math.atan2(preferred[1] - reference[1], preferred[0] - reference[0])
    candidates = [preferred]
    for degrees in ORBIT_SEARCH_DEGREES:
        for sign in (1, -1):
            angle = base_angle + sign * math.radians(degrees)
            candidates.append((reference[0] + radius * math.cos(angle), reference[1] + radius * math.sin(angle)))
    for candidate in candidates:
        clamped = clamp_to_pitch(candidate)
        if _is_clear(clamped, occupied):
            return clamped
    return clamp_to_pitch(preferred)


def yards_from_goal(point: Point, team: Team) -> tuple[float, float]:
    u, v = to_frame(point, team)
    return (GOAL_LINE_RIGHT - u) / YARD, (v - TOUCHLINE_TOP) / YARD
