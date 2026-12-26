import numpy as np

from match_tracks import labels, settings
from match_tracks.tracks import AWAY, HOME, NO_POSSESSION, MatchTracks, attacks_positive_x, goalkeeper_slot, \
    mirror_across_long_axis, to_attacking_frame

L, W = settings.STANDARD_PITCH_LENGTH_M, settings.STANDARD_PITCH_WIDTH_M


def test_attacking_frame_rotates_both_axes_so_wings_stay_on_the_attackers_left_and_right():
    point = np.array([[10.0, 5.0]])
    assert np.allclose(to_attacking_frame(point, attacks_positive=True), [[10.0, 5.0]])
    assert np.allclose(to_attacking_frame(point, attacks_positive=False), [[L - 10.0, W - 5.0]])


def test_attacking_frame_twice_is_the_identity():
    point = np.array([[33.0, 12.0], [70.0, 60.0]])
    assert np.allclose(to_attacking_frame(to_attacking_frame(point, False), False), point)


def test_mirror_only_flips_across_the_pitch():
    assert np.allclose(mirror_across_long_axis(np.array([[20.0, 10.0]])), [[20.0, W - 10.0]])


def _tracks(home_x: float, away_x: float, frames: int = 4) -> MatchTracks:
    home = np.full((frames, 2, 2), [home_x, 30.0])
    away = np.full((frames, 2, 2), [away_x, 30.0])
    home[:, 0, 0], away[:, 0, 0] = 1.0, L - 1.0
    return MatchTracks(source="test", match_id="t", fps=25.0, pitch_length_m=L, pitch_width_m=W,
                       frame_ids=np.arange(frames), times_s=np.arange(frames) / 25, periods=np.ones(frames, int),
                       ball_xy=np.full((frames, 2), [50.0, 30.0]), home_xy=home, away_xy=away,
                       home_confidence=np.ones((frames, 2)), away_confidence=np.ones((frames, 2)),
                       home_player_ids=np.array(["a", "b"]), away_player_ids=np.array(["c", "d"]),
                       possession=np.zeros(frames, int), dead_ball=np.zeros(frames, bool),
                       segment_ids=np.zeros(frames, np.int64))


def test_team_on_the_left_attacks_positive_x():
    tracks = _tracks(home_x=30.0, away_x=70.0)
    assert attacks_positive_x(tracks, HOME, 1) is True
    assert attacks_positive_x(tracks, AWAY, 1) is False


def test_goalkeeper_is_the_player_closest_to_their_own_goal():
    tracks = _tracks(home_x=30.0, away_x=70.0)
    assert goalkeeper_slot(tracks.home_xy, own_goal_x=0.0) == 0
    assert goalkeeper_slot(tracks.away_xy, own_goal_x=L) == 0


def test_match_tracks_round_trip_through_npz(tmp_path):
    tracks = _tracks(home_x=30.0, away_x=70.0)
    tracks.save(tmp_path / "t.npz")
    loaded = MatchTracks.load(tmp_path / "t.npz")
    assert loaded.match_id == "t" and loaded.fps == 25.0
    assert np.array_equal(loaded.home_xy, tracks.home_xy)


def test_possession_from_events_carries_the_last_event_forward():
    frames = np.arange(1, 11)
    possession = labels.possession_from_events(frames, np.array([3, 7]), np.array([HOME, AWAY]))
    assert list(possession) == [NO_POSSESSION] * 2 + [HOME] * 4 + [AWAY] * 4


def test_nearest_player_possession_needs_a_player_within_range_and_ignores_missing_players():
    ball = np.array([[50.0, 30.0], [50.0, 30.0], [np.nan, np.nan]])
    home = np.array([[[51.0, 30.0], [np.nan, np.nan]], [[90.0, 30.0], [np.nan, np.nan]], [[51.0, 30.0], [np.nan, np.nan]]])
    away = np.array([[[60.0, 30.0]], [[49.0, 30.0]], [[49.0, 30.0]]])
    assert list(labels.possession_from_nearest_player(ball, home, away, max_distance_m=2.0)) == [HOME, AWAY, AWAY]


def test_dead_ball_mask_is_inclusive_of_both_ends():
    assert list(labels.dead_ball_mask(np.arange(1, 8), [(2, 4)])) == [False, True, True, True, False, False, False]


def test_events_default_to_an_empty_table_with_fixed_shapes():
    tracks = _tracks(home_x=30.0, away_x=70.0)
    assert tracks.event_types.shape == (0,) and tracks.event_start_xy.shape == (0, 2)


def test_events_round_trip_and_files_without_events_load_as_empty(tmp_path):
    tracks = _tracks(home_x=30.0, away_x=70.0)
    tracks.event_times_s = np.array([1.5, 3.0])
    tracks.event_frame_ids = np.array([37, 75])
    tracks.event_teams = np.array([HOME, AWAY])
    tracks.event_player_slots = np.array([1, 0])
    tracks.event_receiver_slots = np.array([0, -1])
    tracks.event_types = np.array(["pass", "shot"])
    tracks.event_start_xy = np.array([[30.0, 20.0], [90.0, 34.0]])
    tracks.event_end_xy = np.array([[45.0, 25.0], [np.nan, np.nan]])
    tracks.save(tmp_path / "with.npz")
    loaded = MatchTracks.load(tmp_path / "with.npz")
    assert loaded.event_types.tolist() == ["pass", "shot"]
    assert np.isnan(loaded.event_end_xy[1]).all() and loaded.event_receiver_slots[1] == -1

    old_style = {k: v for k, v in np.load(tmp_path / "with.npz").items() if not k.startswith("event_")}
    np.savez_compressed(tmp_path / "old.npz", **old_style)
    assert MatchTracks.load(tmp_path / "old.npz").event_end_xy.shape == (0, 2)


def test_known_direction_overrides_the_mean_x_guess_and_unknown_periods_fall_back():
    tracks = _tracks(home_x=30.0, away_x=70.0)
    tracks.direction_periods = np.array([2])
    tracks.home_attacks_positive_x = np.array([False])
    assert attacks_positive_x(tracks, HOME, 1) is True
    tracks.direction_periods = np.array([1])
    assert attacks_positive_x(tracks, HOME, 1) is False
    assert attacks_positive_x(tracks, AWAY, 1) is True
