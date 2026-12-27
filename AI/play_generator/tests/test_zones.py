from pathlib import Path
import json, math, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
FIXTURE = Path(__file__).resolve().parent / "fixtures" / "formation.json"
from play_generator.schemas import FormationPlayer, ZonePlay, DefensePlan
from play_generator.rules import group_teams, find_rule_problems, find_defense_problems
from play_generator.zones import zone_of, place_in_zone
from play_generator.resolve import resolve_attack, resolve_defense, build_context
from play_generator.router import _answer_schema, merge_defense
from play_generator import settings
from play_generator.rules import GOAL_LINE_LEFT, YARD, TOUCHLINE_TOP

players = [FormationPlayer(**p) for p in json.loads(FIXTURE.read_text())]
by_name = {p.name: p for p in players}
blue, red = group_teams(players)
results = []
def expect(name, cond, detail=""):
    results.append(bool(cond)); print("PASS" if cond else "FAIL", name, detail)
dist = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1])

expect("blue attacks the left goal", blue.attacks_left_goal and not red.attacks_left_goal)
brooks, reid, anderson, grant = (by_name[n] for n in ("Brooks", "Reid", "Anderson", "Grant"))
expect("Brooks (RB, top of screen) is on blue's right wing", zone_of((brooks.x, brooks.y), blue).startswith("RIGHT_WING"), zone_of((brooks.x, brooks.y), blue))
p = place_in_zone("RIGHT_WING_FINAL_THIRD", (brooks.x, brooks.y), blue, (brooks.x, brooks.y), [])
expect("RIGHT_WING_FINAL_THIRD for blue is top-left of the drawn pitch", GOAL_LINE_LEFT <= p[0] < GOAL_LINE_LEFT + 40 * YARD and TOUCHLINE_TOP <= p[1] < TOUCHLINE_TOP + 16 * YARD, p)

T = lambda kind, zone=None, pid=None, other=None: {"kind": kind, "zone": zone, "relative_to_id": pid, "second_player_id": other}
B = lambda action, to=None, pass_to=None: {"action": action, "to": to, "pass_to": pass_to}
R = lambda pid, to: {"player_id": pid, "to": to}
S = lambda ball, runs, d=1500: {"duration_ms": d, "description": "", "plan": "", "ball": ball, "runs": runs}
red_st = next(p for p in red.players if p.role == "ST"); red_cb = [p for p in red.players if p.role == "CB"]
plan = ZonePlay.model_validate({"name": "overlap", "description": "", "opening": "", "ball_start_player_id": grant.id, "steps": [
    S(B("pass", pass_to=reid.id), [R(brooks.id, T("beyond", pid=reid.id)), R(anderson.id, T("zone", "PENALTY_SPOT"))]),
    S(B("pass", pass_to=brooks.id), [R(grant.id, T("near", pid=reid.id)), R(anderson.id, T("zone", "NEAR_POST"))]),
    S(B("dribble", T("zone", "BYLINE_RIGHT")), [R(grant.id, T("zone", "EDGE_OF_BOX_CENTRE"))]),
    S(B("pass", pass_to=anderson.id), [R(reid.id, T("zone", "FAR_POST"))]),
    S(B("shot"), [R(grant.id, T("near", pid=anderson.id))], 1000)]})
resolved, placement = resolve_attack(plan, players)
rules = find_rule_problems(resolved, players)
expect("valid zone play resolves with no problems", not placement and not rules.all, placement + rules.all)
pos = lambda step, pid: next((a.x, a.y) for a in resolved.steps[step].actions if a.player_id == pid and a.x is not None)
b1 = pos(0, brooks.id)
expect("Brooks' overlap ends ahead of Reid (toward x=0) and outside him (smaller y)", b1[0] < reid.x and b1[1] < reid.y, f"Brooks {b1} vs Reid {(reid.x, reid.y)}")
a1 = pos(0, anderson.id)
expect("Anderson lands near the drawn penalty spot (12 yd from the left goal line)", abs(a1[0] - (GOAL_LINE_LEFT + 12 * YARD)) <= 2 * YARD and abs(a1[1] - 350) <= 3 * YARD, a1)
cross = pos(2, brooks.id)
expect("Brooks crosses from the right byline: 1-4 yd off the left goal line, top side of the box", GOAL_LINE_LEFT + YARD - 1 <= cross[0] <= GOAL_LINE_LEFT + 4 * YARD + 1 and 180 <= cross[1] <= 270, cross)
a2 = pos(1, anderson.id)
expect("near-post run stays on the pitch, 3-7 yd off the goal line", GOAL_LINE_LEFT + 3 * YARD - 1 <= a2[0] <= GOAL_LINE_LEFT + 7 * YARD + 1, a2)
print("   positions per step:", [[(a.player_id, a.x, a.y) for a in s.actions if a.x is not None] for s in resolved.steps])

ctx = build_context(players)
bad = ZonePlay.model_validate({"name": "b", "description": "", "opening": "", "ball_start_player_id": grant.id, "steps": [
    S(B("hold"), [R(brooks.id, T("goal_side_of", pid=reid.id)), R(reid.id, T("beyond", pid=red_st.id)),
                  R(anderson.id, T("zone")), R(grant.id, T("zone", "CENTRE_FINAL_THIRD"))])]})
_, bad_problems = resolve_attack(bad, players)
expect("relation team mistakes and missing targets are hard problems", len(bad_problems) == 4, bad_problems)

defense = DefensePlan.model_validate({"steps": [
    {"plan": "", "moves": [{"player_id": red_cb[0].id, "to": T("goal_side_of", pid=anderson.id)}, {"player_id": red_st.id, "to": T("press", pid=grant.id)}]},
    {"plan": "", "moves": [{"player_id": red_cb[1].id, "to": T("goal_side_of", pid=anderson.id)}, {"player_id": red_cb[0].id, "to": T("between", pid=reid.id, other=anderson.id)}]},
    {"plan": "", "moves": [{"player_id": red_cb[0].id, "to": T("zone", "SIX_YARD_BOX")}]},
    {"plan": "", "moves": [{"player_id": red_st.id, "to": T("press", pid=grant.id)}]},
    {"plan": "", "moves": [{"player_id": red_cb[1].id, "to": T("goal_side_of", pid=anderson.id)}]}]})
structural = find_defense_problems(defense, resolved, red)
moves, dproblems = resolve_defense(defense, resolved, players, blue)
expect("pressing a non-holder in step 4 is caught", any("only press the ball carrier" in p for p in dproblems) and not structural.hard, dproblems)
cb_mark = next((m.x, m.y) for m in moves[0] if m.player_id == red_cb[0].id)
expect("red CB marks goal-side of Anderson (between him and x=0)", cb_mark[0] < a1[0] and dist(cb_mark, a1) <= settings.GOAL_SIDE_DISTANCE + 1, f"{cb_mark} vs Anderson {a1}")
merged = merge_defense(resolved, moves)
for step_index, step in enumerate(merged.steps):
    ends = [(a.player_id, (a.x, a.y)) for a in step.actions if a.x is not None]
    close = [(i, j, round(dist(p, q))) for k, (i, p) in enumerate(ends) for (j, q) in ends[k + 1:] if dist(p, q) < 30]
    expect(f"step {step_index + 1}: no two movers stacked closer than 30", not close, close)

schema = json.dumps(_answer_schema(ZonePlay, sorted(p.id for p in players)))
expect("schema restricts player ids", schema.count('"enum": [' + ", ".join(str(i) for i in sorted(p.id for p in players))) >= 5)
expect("opening comes before ball_start_player_id in the schema", list(json.loads(schema)["properties"]).index("opening") < list(json.loads(schema)["properties"]).index("ball_start_player_id"))
expect("schema restricts zone names", '"RIGHT_WING_FINAL_THIRD"' in schema and '"behind_line"' in schema)
print(f"\n{sum(results)}/{len(results)} passed")

wide = ZonePlay.model_validate({"name": "w", "description": "", "opening": "", "ball_start_player_id": grant.id, "steps": [
    S(B("hold"), [R(reid.id, T("zone", "EDGE_OF_BOX_CENTRE")), R(brooks.id, T("beyond", pid=reid.id))])]})
wide_resolved, _ = resolve_attack(wide, players)
bw = next((a.x, a.y) for a in wide_resolved.steps[0].actions if a.player_id == brooks.id)
expect("overlap stays wide when the winger cuts inside", bw[1] < TOUCHLINE_TOP + 16 * YARD and bw[0] < 200, bw)
print(f"{sum(results)}/{len(results)} passed incl. wide overlap")

carry = ZonePlay.model_validate({"name": "c", "description": "", "opening": "", "ball_start_player_id": brooks.id, "steps": [
    S(B("hold"), [R(brooks.id, T("beyond", pid=reid.id)), R(anderson.id, T("zone", "PENALTY_SPOT"))]),
    S(B("dribble", T("beyond", pid=reid.id)), [R(anderson.id, T("zone", "NEAR_POST"))]),
    S(B("pass"), [R(anderson.id, T("zone", "SIX_YARD_BOX"))]),
    S(B("shot"), []),
    S(B("hold"), [R(reid.id, T("zone", "PENALTY_SPOT"))])]})
_, carry_problems = resolve_attack(carry, players)
for label, needle in [("ball carrier listed in runs", "can't be in runs"), ("ball carrier dribbling beyond", "run without the ball"),
                      ("pass with no pass_to", "pass_to is empty"), ("a step after the shot", "shot must be the last step")]:
    expect(f"{label} is a hard problem", any(needle in p for p in carry_problems), carry_problems)
print(f"{sum(results)}/{len(results)} passed incl. ball-carrier rules")
