# MatchTracks format (what every data source must produce)

One `MatchTracks` per match (`AI/match_tracks/tracks.py`), written with `MatchTracks.save` as a compressed `.npz`.
Shared by the defense model and the offensive side. Every source (Metrica, SkillCorner, PFF, our own game reviewer)
fills in the same fields. Shared settings (possession, event types) are in `AI/match_tracks/settings.py`.
Provider loaders are in `AI/match_tracks/sources/`; `python -m match_tracks.build` (run from `AI/`) downloads and writes
processed provider tracks to `AI/match_tracks/_processed/tracks/`, and `match_tracks.build.load_all_tracks(dirs)` reads
every `.npz` in the given folders.

## Coordinates

- Metres, origin at the top-left corner of the pitch as the camera sees it; x runs along the length, y across, y points down.
- Not flipped for attacking direction; the pipeline works out each team's direction per period and rotates pairs itself.
- `pitch_length_m` / `pitch_width_m` are the real pitch size for that match (youth pitches are smaller than 105 × 68).

## Fields

| Field | Shape, dtype | Meaning |
|---|---|---|
| `source`, `match_id` | str | e.g. `"pulsepitch"`, `"pulsepitch_<GameVideo id>"` |
| `fps` | float | frames per second of the saved frames (after any frame stride) |
| `pitch_length_m`, `pitch_width_m` | float | real pitch size |
| `frame_ids` | (N,) int | video frame number |
| `times_s` | (N,) float | seconds since the start of the match, increasing |
| `periods` | (N,) int | 1, 2, ... (half) |
| `ball_xy` | (N, 2) | metres; NaN when not seen |
| `home_xy`, `away_xy` | (N, P, 2) | one slot per player for the whole match; NaN when off the pitch or not in view |
| `home_confidence`, `away_confidence` | (N, P) | 0–1; how much to trust that position (pitch calibration quality, detection score) |
| `home_player_ids`, `away_player_ids` | (P,) str | stable id per slot (track id is fine) |
| `possession` | (N,) int | 0 home, 1 away, -1 unknown |
| `dead_ball` | (N,) bool | true from a stoppage until the restart; also true on replay / close-up frames |
| `segment_ids` | (N,) int64 | increases by one at every camera cut and never goes back; pairs never span two segments. All zeros for provider tracking |

Possession for nearest-player sources: `match_tracks.labels.possession_from_nearest_player`, with
`settings.NEAREST_PLAYER_MAX_DISTANCE_M` (TODO(gregor)).

## Optional attack direction per period

Both empty (K = 0) or missing means unknown; any period not listed falls back to comparing the two teams' mean x.

| Field | Shape, dtype | Meaning |
|---|---|---|
| `direction_periods` | (K,) int64 | period numbers this covers, e.g. `[1, 2]` |
| `home_attacks_positive_x` | (K,) bool | for each of those periods, true if home attacks toward +x; away is the opposite |

## Optional events table (on-ball actions, for the offensive side)

The defense pipeline ignores it. Every array has the same length E; a match with no events uses E = 0 with these
exact shapes and dtypes, and a file saved without these keys loads as an empty table.

| Field | Shape, dtype | Meaning |
|---|---|---|
| `event_times_s` | (E,) float64 | same clock as `times_s` |
| `event_frame_ids` | (E,) int64 | video frame number of the event |
| `event_teams` | (E,) int64 | 0 home, 1 away: the team that performed the action |
| `event_player_slots` | (E,) int64 | slot in that team's `*_xy` arrays; -1 if unknown |
| `event_receiver_slots` | (E,) int64 | receiving slot on the same team (passes); -1 if none or unknown |
| `event_types` | (E,) str | one of `settings.EVENT_TYPES` (TODO(gregor): list not decided yet) |
| `event_start_xy` | (E, 2) float64 | metres, same coordinates as the tracking; NaN if unknown |
| `event_end_xy` | (E, 2) float64 | metres; NaN if unknown or the action has no end point |

## Identity across frames

A player only needs the same slot for a few seconds at a time (one pair spans `DELTA_RANGE_SECONDS`), so broken tracks
across a match are fine as long as they don't swap players within that window.
