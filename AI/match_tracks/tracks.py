from dataclasses import dataclass, field, fields
from pathlib import Path

import numpy as np

from . import settings

HOME, AWAY = 0, 1
NO_POSSESSION = -1
NO_SLOT = -1
PLAYERS_PER_TEAM = 11


@dataclass
class MatchTracks:
    source: str
    match_id: str
    fps: float
    pitch_length_m: float
    pitch_width_m: float
    frame_ids: np.ndarray       # (N,) int
    times_s: np.ndarray         # (N,) float, seconds since the start of the match
    periods: np.ndarray         # (N,) int
    ball_xy: np.ndarray         # (N, 2) metres, NaN when the ball isn't seen
    home_xy: np.ndarray         # (N, P_home, 2) metres, NaN when the player isn't on the pitch or isn't seen
    away_xy: np.ndarray         # (N, P_away, 2)
    home_confidence: np.ndarray  # (N, P_home) in [0, 1]; 1 for provider tracking, from calibration for our footage
    away_confidence: np.ndarray  # (N, P_away)
    home_player_ids: np.ndarray  # (P_home,) str
    away_player_ids: np.ndarray  # (P_away,) str
    possession: np.ndarray      # (N,) HOME, AWAY or NO_POSSESSION
    dead_ball: np.ndarray       # (N,) bool
    segment_ids: np.ndarray     # (N,) int, changes at every camera cut; pairs never cross a change
    direction_periods: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.int64))          # (K,) period numbers
    home_attacks_positive_x: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=bool))       # (K,) for those periods
    event_times_s: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.float64))         # (E,)
    event_frame_ids: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.int64))         # (E,)
    event_teams: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.int64))             # (E,) HOME or AWAY
    event_player_slots: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.int64))      # (E,) slot in that team's arrays, NO_SLOT if unknown
    event_receiver_slots: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.int64))    # (E,) same team's receiving slot, NO_SLOT if none
    event_types: np.ndarray = field(default_factory=lambda: np.zeros(0, dtype=np.str_))              # (E,) str
    event_start_xy: np.ndarray = field(default_factory=lambda: np.zeros((0, 2), dtype=np.float64))   # (E, 2) metres, NaN if unknown
    event_end_xy: np.ndarray = field(default_factory=lambda: np.zeros((0, 2), dtype=np.float64))     # (E, 2) metres, NaN if unknown

    def team_xy(self, team: int) -> np.ndarray:
        return self.home_xy if team == HOME else self.away_xy

    def team_confidence(self, team: int) -> np.ndarray:
        return self.home_confidence if team == HOME else self.away_confidence

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(path, **{f.name: np.asarray(getattr(self, f.name)) for f in fields(self)})

    @classmethod
    def load(cls, path: Path) -> "MatchTracks":
        with np.load(path, allow_pickle=False) as data:
            values = {f.name: data[f.name] for f in fields(cls) if f.name in data.files}
        for name in ("source", "match_id"):
            values[name] = str(values[name])
        for name in ("fps", "pitch_length_m", "pitch_width_m"):
            values[name] = float(values[name])
        return cls(**values)


def attacks_positive_x(tracks: MatchTracks, team: int, period: int) -> bool:
    known = np.flatnonzero(tracks.direction_periods == period)
    if len(known):
        home_positive = bool(tracks.home_attacks_positive_x[known[0]])
        return home_positive if team == HOME else not home_positive
    in_period = tracks.periods == period
    own_mean_x = np.nanmean(tracks.team_xy(team)[in_period, :, 0])
    other_mean_x = np.nanmean(tracks.team_xy(1 - team)[in_period, :, 0])
    return bool(own_mean_x < other_mean_x)


def to_attacking_frame(points: np.ndarray, attacks_positive: bool, pitch_length_m: float = settings.STANDARD_PITCH_LENGTH_M,
                       pitch_width_m: float = settings.STANDARD_PITCH_WIDTH_M) -> np.ndarray:
    if attacks_positive:
        return points.copy()
    rotated = points.copy()
    rotated[..., 0] = pitch_length_m - points[..., 0]
    rotated[..., 1] = pitch_width_m - points[..., 1]
    return rotated


def mirror_across_long_axis(points: np.ndarray, pitch_width_m: float = settings.STANDARD_PITCH_WIDTH_M) -> np.ndarray:
    mirrored = points.copy()
    mirrored[..., 1] = pitch_width_m - points[..., 1]
    return mirrored


def goalkeeper_slot(team_xy: np.ndarray, own_goal_x: float) -> int:
    on_pitch = ~np.isnan(team_xy[..., 0])
    distance = np.abs(team_xy[..., 0] - own_goal_x)
    mean_distance = np.where(on_pitch.any(axis=0), np.nansum(np.where(on_pitch, distance, 0), axis=0)
                             / np.maximum(on_pitch.sum(axis=0), 1), np.inf)
    return int(np.argmin(mean_distance))



def goalkeepers_by_period(tracks: MatchTracks) -> dict[tuple[int, int], int]:
    keepers = {}
    for period in np.unique(tracks.periods):
        in_period = tracks.periods == period
        for team in (HOME, AWAY):
            own_goal_x = 0.0 if attacks_positive_x(tracks, team, period) else tracks.pitch_length_m
            keepers[(team, int(period))] = goalkeeper_slot(tracks.team_xy(team)[in_period], own_goal_x)
    return keepers


def team_slots(team_xy: np.ndarray, reference_index: int) -> tuple[np.ndarray | None, str | None]:
    on_pitch = ~np.isnan(team_xy[reference_index, :, 0])
    if not on_pitch.any():
        return None, "team_not_visible"
    if np.isnan(team_xy[:, on_pitch, 0]).any():
        return None, "player_missing"
    if on_pitch.sum() > PLAYERS_PER_TEAM:
        return None, "more_than_11_on_pitch"
    return np.flatnonzero(on_pitch), None


def pad_players(values: np.ndarray, fill) -> np.ndarray:
    if len(values) > PLAYERS_PER_TEAM:
        raise ValueError(f"{len(values)} players can't be padded to {PLAYERS_PER_TEAM}")
    padded = np.full((PLAYERS_PER_TEAM, *values.shape[1:]), fill, dtype=float)
    padded[:len(values)] = values
    return padded
