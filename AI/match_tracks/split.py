from pathlib import Path

import numpy as np

SplitConfig = dict[str, list[tuple[str, tuple[int, ...] | None]]]
FILE_KEYS = ("source", "match_id")


def _load_match(path: Path, periods: tuple[int, ...] | None,
                per_match_keys: tuple[str, ...]) -> tuple[dict[str, np.ndarray], dict[str, np.ndarray]]:
    with np.load(path, allow_pickle=False) as data:
        values = {key: data[key] for key in data.files if key not in FILE_KEYS}
    missing = [key for key in per_match_keys if key not in values]
    if missing:
        raise ValueError(f"{path.name} has no {missing}")
    per_match = {key: values.pop(key) for key in per_match_keys}
    row_count = len(values["period"])
    not_per_row = [key for key, rows in values.items() if rows.ndim == 0 or len(rows) != row_count]
    if not_per_row:
        raise ValueError(f"{path.name}: {not_per_row} don't have one entry per row; list them in per_match_keys")
    if periods is not None:
        keep = np.isin(values["period"], periods)
        values = {key: rows[keep] for key, rows in values.items()}
    return values, per_match


def load_split(split: SplitConfig, name: str, processed_dir: Path,
               per_match_keys: tuple[str, ...] = ()) -> dict[str, np.ndarray]:
    parts, shared = [], None
    for match_id, periods in split[name]:
        rows, per_match = _load_match(Path(processed_dir) / f"{match_id}.npz", periods, per_match_keys)
        if shared is None:
            shared = per_match
        elif any(not np.array_equal(shared[key], per_match[key]) for key in per_match_keys):
            raise ValueError(f"{match_id} was processed with different {per_match_keys} from the other matches in '{name}'")
        rows["match_id"] = np.full(len(rows["period"]), match_id)
        parts.append(rows)
    if not parts:
        raise ValueError(f"SPLIT['{name}'] lists no matches")
    return {**{key: np.concatenate([part[key] for part in parts]) for key in parts[0]}, **shared}


def check_no_overlap(split: SplitConfig) -> None:
    claimed = {}
    for name, entries in split.items():
        for match_id, periods in entries:
            for period in (None,) if periods is None else periods:
                for other_name, other_period in claimed.get(match_id, []):
                    if period is None or other_period is None or period == other_period:
                        where = f"listed twice in '{name}'" if other_name == name else f"in both '{other_name}' and '{name}'"
                        raise ValueError(f"{match_id} period {period} is {where}")
                claimed.setdefault(match_id, []).append((name, period))
