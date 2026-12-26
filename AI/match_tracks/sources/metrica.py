import numpy as np
import pandas as pd

from .. import labels, settings
from ..tracks import AWAY, HOME, MatchTracks
from .fetch import metrica_path

SOURCE = "metrica"
FPS = 25.0
TEAM_CODES = {"Home": HOME, "Away": AWAY}
STOPPAGE_TYPES = {"BALL OUT", "FAULT RECEIVED"}
STOPPAGE_SHOT_SUBTYPE_WORDS = ("OUT", "GOAL")
RESTART_TYPES = {"SET PIECE"}
RESTART_PASS_SUBTYPES = {"GOAL KICK"}


def _read_team_csv(path) -> tuple[pd.DataFrame, list[str]]:
    raw = pd.read_csv(path, skiprows=2)
    columns = list(raw.columns)
    renamed, player_ids = {}, []
    for i, name in enumerate(columns):
        if name.startswith("Player") or name == "Ball":
            base = "ball" if name == "Ball" else name
            renamed[name] = f"{base}_x"
            renamed[columns[i + 1]] = f"{base}_y"
            if base != "ball":
                player_ids.append(base)
    return raw.rename(columns=renamed), player_ids


def _team_xy(frame: pd.DataFrame, player_ids: list[str]) -> np.ndarray:
    xy = np.stack([frame[[f"{pid}_x", f"{pid}_y"]].to_numpy(dtype=float) for pid in player_ids], axis=1)
    return _to_metres(xy)


def _to_metres(xy: np.ndarray) -> np.ndarray:
    metres = xy.copy()
    metres[..., 0] *= settings.STANDARD_PITCH_LENGTH_M
    metres[..., 1] *= settings.STANDARD_PITCH_WIDTH_M
    return metres


def _read_events(game: str) -> pd.DataFrame:
    events = pd.read_csv(metrica_path(game, "events"))
    events = events.rename(columns={"Team": "team", "Type": "type", "Subtype": "subtype",
                                    "Start Frame": "start_frame", "End Frame": "end_frame"})
    events["team"] = events["team"].map(TEAM_CODES)
    events["subtype"] = events["subtype"].fillna("")
    return events.sort_values("start_frame", kind="stable").reset_index(drop=True)


def _is_stoppage(event) -> bool:
    if event.type in STOPPAGE_TYPES:
        return True
    return event.type == "SHOT" and any(word in event.subtype for word in STOPPAGE_SHOT_SUBTYPE_WORDS)


def _is_restart(event) -> bool:
    return event.type in RESTART_TYPES or (event.type == "PASS" and event.subtype in RESTART_PASS_SUBTYPES)


def dead_ball_windows(events: pd.DataFrame) -> list[tuple[int, int]]:
    windows, stopped_at = [], None
    for event in events.itertuples():
        if stopped_at is None and _is_stoppage(event):
            stopped_at = event.start_frame
        elif stopped_at is not None and _is_restart(event):
            windows.append((stopped_at, event.start_frame))
            stopped_at = None
    return windows


def load_match(game: str) -> MatchTracks:
    home, home_ids = _read_team_csv(metrica_path(game, "home"))
    away, away_ids = _read_team_csv(metrica_path(game, "away"))
    if not np.array_equal(home["Frame"].to_numpy(), away["Frame"].to_numpy()):
        raise ValueError(f"Metrica game {game}: home and away tracking files have different frames")

    frame_ids = home["Frame"].to_numpy(dtype=int)
    ball_xy = _to_metres(home[["ball_x", "ball_y"]].to_numpy(dtype=float))
    home_xy, away_xy = _team_xy(home, home_ids), _team_xy(away, away_ids)
    events = _read_events(game)

    if settings.require("POSSESSION_SOURCE") == "events":
        possession_events = events[events["type"].isin(settings.require("POSSESSION_EVENT_TYPES"))]
        possession = labels.possession_from_events(frame_ids, possession_events["start_frame"].to_numpy(),
                                                   possession_events["team"].to_numpy())
    else:
        possession = labels.possession_from_nearest_player(ball_xy, home_xy, away_xy,
                                                           settings.require("NEAREST_PLAYER_MAX_DISTANCE_M"))

    return MatchTracks(
        source=SOURCE,
        match_id=f"{SOURCE}_{game}",
        fps=FPS,
        pitch_length_m=settings.STANDARD_PITCH_LENGTH_M,
        pitch_width_m=settings.STANDARD_PITCH_WIDTH_M,
        frame_ids=frame_ids,
        times_s=home["Time [s]"].to_numpy(dtype=float),
        periods=home["Period"].to_numpy(dtype=int),
        ball_xy=ball_xy,
        home_xy=home_xy,
        away_xy=away_xy,
        home_confidence=np.ones(home_xy.shape[:2]),
        away_confidence=np.ones(away_xy.shape[:2]),
        home_player_ids=np.array(home_ids),
        away_player_ids=np.array(away_ids),
        possession=possession,
        dead_ball=labels.dead_ball_mask(frame_ids, dead_ball_windows(events)),
        segment_ids=np.zeros(len(frame_ids), dtype=np.int64),
    )
