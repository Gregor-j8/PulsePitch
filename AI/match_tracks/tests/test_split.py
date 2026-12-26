import numpy as np
import pytest

from match_tracks.split import check_no_overlap, load_split

SPLIT = {"train": [("a", None)], "val": [("b", (1,))], "test": [("b", (2,))]}


def _write(directory, match_id, periods, offsets=None):
    extra = {} if offsets is None else {"offsets_s": np.array(offsets)}
    np.savez_compressed(directory / f"{match_id}.npz", source="test", match_id=match_id,
                        value=np.arange(len(periods), dtype=float), period=np.array(periods), **extra)


def test_load_split_keeps_only_the_listed_periods(tmp_path):
    _write(tmp_path, "a", [1, 1, 2])
    _write(tmp_path, "b", [1, 2, 2])
    assert load_split(SPLIT, "train", tmp_path)["value"].tolist() == [0.0, 1.0, 2.0]
    assert load_split(SPLIT, "val", tmp_path)["value"].tolist() == [0.0]
    test = load_split(SPLIT, "test", tmp_path)
    assert test["value"].tolist() == [1.0, 2.0] and test["match_id"].tolist() == ["b", "b"]


def test_per_match_keys_are_kept_once_and_not_filtered_by_period(tmp_path):
    _write(tmp_path, "a", [1, 2], offsets=(0.0, 0.5))
    _write(tmp_path, "b", [1, 2], offsets=(0.0, 0.5))
    loaded = load_split({"train": [("a", (1,)), ("b", None)]}, "train", tmp_path, per_match_keys=("offsets_s",))
    assert loaded["value"].tolist() == [0.0, 0.0, 1.0]
    assert loaded["offsets_s"].tolist() == [0.0, 0.5]


def test_matches_processed_with_different_per_match_values_are_rejected(tmp_path):
    _write(tmp_path, "a", [1], offsets=(0.0, 0.5))
    _write(tmp_path, "b", [1], offsets=(0.0, 0.2))
    with pytest.raises(ValueError, match="offsets_s"):
        load_split({"train": [("a", None), ("b", None)]}, "train", tmp_path, per_match_keys=("offsets_s",))


def test_unlisted_per_match_arrays_fail_with_a_clear_message(tmp_path):
    _write(tmp_path, "a", [1, 1, 2], offsets=(0.0, 0.5))
    with pytest.raises(ValueError, match="per_match_keys"):
        load_split(SPLIT, "train", tmp_path)


def test_missing_per_match_key_names_the_file(tmp_path):
    _write(tmp_path, "a", [1])
    with pytest.raises(ValueError, match="a.npz has no"):
        load_split({"train": [("a", None)]}, "train", tmp_path, per_match_keys=("offsets_s",))


def test_empty_split_fails_loudly(tmp_path):
    with pytest.raises(ValueError):
        load_split({"test": []}, "test", tmp_path)


@pytest.mark.parametrize("bad_split", [
    {"train": [("a", None)], "val": [("a", (2,))]},
    {"val": [("b", (1, 2))], "test": [("b", (2,))]},
    {"train": [("a", None), ("a", (1,))]},
])
def test_overlapping_splits_are_rejected(bad_split):
    with pytest.raises(ValueError):
        check_no_overlap(bad_split)


def test_disjoint_split_passes():
    check_no_overlap(SPLIT)
