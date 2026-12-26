import pandas as pd
import pytest

from match_tracks.sources import metrica


@pytest.mark.parametrize("rows, expected", [
    ([("BALL OUT", ""), ("PASS", ""), ("SET PIECE", "THROW IN")], [(10, 30)]),
    ([("SHOT", "ON TARGET-GOAL"), ("SET PIECE", "KICK OFF")], [(10, 20)]),
    ([("FAULT RECEIVED", ""), ("PASS", "GOAL KICK")], [(10, 20)]),
    ([("SHOT", "ON TARGET-SAVED"), ("PASS", "")], []),
])
def test_dead_ball_windows_run_from_stoppage_to_restart(rows, expected):
    events = pd.DataFrame([{"type": t, "subtype": s, "start_frame": 10 * (i + 1)} for i, (t, s) in enumerate(rows)])
    assert metrica.dead_ball_windows(events) == expected
