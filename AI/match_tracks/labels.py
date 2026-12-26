import numpy as np

from .tracks import AWAY, HOME, NO_POSSESSION


def possession_from_events(frame_ids: np.ndarray, event_start_frames: np.ndarray, event_teams: np.ndarray) -> np.ndarray:
    order = np.argsort(event_start_frames, kind="stable")
    starts, teams = event_start_frames[order], event_teams[order]
    latest_event = np.searchsorted(starts, frame_ids, side="right") - 1
    possession = np.full(len(frame_ids), NO_POSSESSION, dtype=int)
    has_event = latest_event >= 0
    possession[has_event] = teams[latest_event[has_event]]
    return possession


def possession_from_nearest_player(ball_xy: np.ndarray, home_xy: np.ndarray, away_xy: np.ndarray,
                                   max_distance_m: float) -> np.ndarray:
    home_nearest = np.nanmin(np.linalg.norm(home_xy - ball_xy[:, None, :], axis=-1), axis=1, initial=np.inf,
                             where=~np.isnan(home_xy[..., 0]))
    away_nearest = np.nanmin(np.linalg.norm(away_xy - ball_xy[:, None, :], axis=-1), axis=1, initial=np.inf,
                             where=~np.isnan(away_xy[..., 0]))
    nearest_team = np.where(home_nearest <= away_nearest, HOME, AWAY)
    close_enough = np.minimum(home_nearest, away_nearest) <= max_distance_m

    possession = np.full(len(ball_xy), NO_POSSESSION, dtype=int)
    current = NO_POSSESSION
    for i in range(len(ball_xy)):
        if close_enough[i]:
            current = nearest_team[i]
        possession[i] = current
    return possession


def dead_ball_mask(frame_ids: np.ndarray, windows: list[tuple[int, int]]) -> np.ndarray:
    dead = np.zeros(len(frame_ids), dtype=bool)
    for first, last in windows:
        dead |= (frame_ids >= first) & (frame_ids <= last)
    return dead
