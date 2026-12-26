STANDARD_PITCH_LENGTH_M = 105.0
STANDARD_PITCH_WIDTH_M = 68.0

POSSESSION_SOURCE = None                # TODO(gregor): provider data (Metrica): "events" or "nearest_player"; our footage always uses nearest_player
POSSESSION_EVENT_TYPES = None           # TODO(gregor): events only; Metrica event Types that mean "this team has the ball", e.g. a set of "PASS", "RECOVERY", ...
NEAREST_PLAYER_MAX_DISTANCE_M = None    # TODO(gregor): how close a player must be to the ball to count as having it (every producer)
EVENT_TYPES = None                      # TODO(gregor): allowed MatchTracks event_types values, shared by every source


def require(name: str):
    value = globals()[name]
    if value is None:
        raise ValueError(f"Set {name} in AI/match_tracks/settings.py before running this")
    return value
