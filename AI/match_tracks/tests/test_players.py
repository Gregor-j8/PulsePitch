import numpy as np

from match_tracks import settings
from match_tracks.tracks import AWAY, HOME, PLAYERS_PER_TEAM, MatchTracks, goalkeepers_by_period, pad_players, team_slots

L, W = settings.STANDARD_PITCH_LENGTH_M, settings.STANDARD_PITCH_WIDTH_M
NAN = [np.nan, np.nan]


def test_team_slots_keeps_players_on_the_pitch_at_the_reference_frame():
    team = np.array([[[1.0, 1.0], NAN, [3.0, 3.0]],
                     [[1.5, 1.0], [2.0, 2.0], [3.5, 3.0]]])
    slots, reason = team_slots(team, reference_index=0)
    assert slots.tolist() == [0, 2] and reason is None


def test_team_slots_rejects_a_player_who_goes_missing_and_an_empty_team():
    team = np.array([[[1.0, 1.0], [2.0, 2.0]], [[1.5, 1.0], NAN]])
    assert team_slots(team, reference_index=0) == (None, "player_missing")
    assert team_slots(np.full((2, 2, 2), np.nan), reference_index=0) == (None, "team_not_visible")


def test_team_slots_rejects_more_than_eleven():
    assert team_slots(np.zeros((1, PLAYERS_PER_TEAM + 1, 2)), reference_index=0) == (None, "more_than_11_on_pitch")


def test_pad_players_fills_up_to_eleven():
    padded = pad_players(np.array([[1.0, 2.0], [3.0, 4.0]]), np.nan)
    assert padded.shape == (PLAYERS_PER_TEAM, 2)
    assert np.allclose(padded[:2], [[1.0, 2.0], [3.0, 4.0]]) and np.isnan(padded[2:]).all()


def test_pad_players_rejects_more_than_eleven():
    import pytest
    with pytest.raises(ValueError):
        pad_players(np.zeros((PLAYERS_PER_TEAM + 1, 2)), np.nan)


def test_goalkeepers_by_period_follow_the_teams_switching_ends():
    frames = 4
    home = np.full((frames, 2, 2), [30.0, 30.0])
    away = np.full((frames, 2, 2), [70.0, 30.0])
    home[:2, 0, 0], away[:2, 1, 0] = 1.0, L - 1.0
    home[2:, :, 0], away[2:, :, 0] = 70.0, 30.0
    home[2:, 1, 0], away[2:, 0, 0] = L - 1.0, 1.0
    tracks = MatchTracks(source="test", match_id="t", fps=25.0, pitch_length_m=L, pitch_width_m=W,
                         frame_ids=np.arange(frames), times_s=np.arange(frames) / 25, periods=np.array([1, 1, 2, 2]),
                         ball_xy=np.full((frames, 2), [50.0, 30.0]), home_xy=home, away_xy=away,
                         home_confidence=np.ones((frames, 2)), away_confidence=np.ones((frames, 2)),
                         home_player_ids=np.array(["a", "b"]), away_player_ids=np.array(["c", "d"]),
                         possession=np.zeros(frames, int), dead_ball=np.zeros(frames, bool),
                         segment_ids=np.zeros(frames, np.int64))
    assert goalkeepers_by_period(tracks) == {(HOME, 1): 0, (AWAY, 1): 1, (HOME, 2): 1, (AWAY, 2): 0}
