from pathlib import Path
import json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
FIXTURE = Path(__file__).resolve().parent / "fixtures" / "formation.json"
from play_generator.schemas import FormationPlayer, ZonePlay
from play_generator.resolve import resolve_attack
from play_generator.rules import find_rule_problems
from play_generator.football_rules import find_pass_shape_problems
from play_generator.idea_facts import extract_idea_facts
from play_generator.idea_check import check_against_idea

players = [FormationPlayer(**p) for p in json.loads(FIXTURE.read_text())]
P = {p.name: p.id for p in players}
results = []
def expect(name, cond, detail=""):
    results.append(bool(cond)); print("PASS" if cond else "FAIL", name, "" if cond else detail)
T = lambda kind, zone=None, pid=None: {"kind": kind, "zone": zone, "relative_to_id": pid, "second_player_id": None}
B = lambda action, to=None, pass_to=None: {"action": action, "to": to, "pass_to": pass_to}
R = lambda pid, to: {"player_id": pid, "to": to}
S = lambda ball, runs: {"duration_ms": 1500, "description": "", "plan": "", "ball": ball, "runs": runs}
def play(start, *steps):
    return ZonePlay.model_validate({"name": "t", "description": "", "opening": "", "ball_start_player_id": P[start], "steps": list(steps)})
def run(idea, plan):
    resolved, placement = resolve_attack(plan, players)
    rules = find_rule_problems(resolved, players)
    shape = find_pass_shape_problems(resolved, players)
    idea_problems = check_against_idea(extract_idea_facts(idea, players), plan, resolved, players)
    return placement + rules.hard, shape, idea_problems

OVERLAP = "Our right back overlaps the right winger down the touchline, gets the ball wide and crosses for the striker to shoot."
good = play("Reid",
    S(B("pass", pass_to=P["Brooks"]), [R(P["Brooks"], T("beyond", pid=P["Reid"])), R(P["Anderson"], T("zone", "CENTRE_FINAL_THIRD"))]),
    S(B("cross", pass_to=P["Anderson"]), [R(P["Anderson"], T("zone", "PENALTY_SPOT"))]),
    S(B("shot"), [R(P["Grant"], T("zone", "EDGE_OF_BOX_CENTRE"))]))
ball, shape, idea = run(OVERLAP, good)
expect("proper overlap -> cross -> shot passes every check", not ball and not shape and not idea.all, (ball, shape, idea.all))

browser_run = play("Reid",
    S(B("pass", pass_to=P["Brooks"]), [R(P["Brooks"], T("beyond", pid=P["Reid"]))]),
    S(B("dribble", T("zone", "RIGHT_WING_FINAL_THIRD")), [R(P["Anderson"], T("zone", "EDGE_OF_BOX_CENTRE"))]),
    S(B("shot"), [R(P["Clarke"], T("zone", "RIGHT_HALF_SPACE_FINAL_THIRD"))]))
ball, shape, idea = run(OVERLAP, browser_run)
expect("browser run (Brooks shoots, no cross) fails the idea check: missing cross", any("crosses to Anderson" in p for p in idea.hard), idea.all)
expect("... and the shot by the wrong player", any("Anderson (186) shoots" in p for p in idea.hard), idea.all)

halfway_cross = play("Grant", S(B("cross", pass_to=P["Anderson"]), [R(P["Anderson"], T("zone", "PENALTY_SPOT"))]))
_, shape, _ = run(OVERLAP, halfway_cross)
expect("cross from the middle of the pitch is a hard problem", any("a cross comes from a wing" in p for p in shape), shape)

cross_to_nowhere = play("Reid", S(B("cross", pass_to=P["Grant"]), [R(P["Anderson"], T("zone", "PENALTY_SPOT"))]))
_, shape, _ = run(OVERLAP, cross_to_nowhere)
expect("cross to a player outside the box is a hard problem", any("a cross goes into the box" in p for p in shape), shape)

CUT = "Our left winger dribbles to the byline and cuts it back for the centre mid arriving at the penalty spot to shoot."
good_cut = play("Wilson",
    S(B("dribble", T("zone", "BYLINE_LEFT")), [R(P["Grant"], T("zone", "EDGE_OF_BOX_CENTRE"))]),
    S(B("cut_back", pass_to=P["Grant"]), [R(P["Grant"], T("zone", "PENALTY_SPOT"))]),
    S(B("shot"), [R(P["Anderson"], T("zone", "NEAR_POST"))]))
ball, shape, idea = run(CUT, good_cut)
expect("proper cut-back passes every check", not ball and not shape and not idea.hard, (ball, shape, idea.all))
early_cut = play("Wilson", S(B("cut_back", pass_to=P["Grant"]), [R(P["Grant"], T("zone", "PENALTY_SPOT"))]))
_, shape, _ = run(CUT, early_cut)
expect("cut-back from far from the byline is a hard problem", any("a cut-back comes from the byline" in p for p in shape), shape)

ONE_TWO = "Our centre mid plays a one-two with the striker, then runs onto the return pass and shoots from the edge of the box."
lazy_one_two = play("Grant",
    S(B("pass", pass_to=P["Anderson"]), [R(P["Reid"], T("zone", "RIGHT_WING_FINAL_THIRD"))]),
    S(B("pass", pass_to=P["Grant"]), [R(P["Clarke"], T("zone", "RIGHT_HALF_SPACE_FINAL_THIRD"))]),
    S(B("shot"), [R(P["Reid"], T("zone", "FAR_POST"))]))
ball, shape, idea = run(ONE_TWO, lazy_one_two)
expect("one-two found, but shot from halfway fails the place check", any("edge of the box" in p and "but in the play he is in" in p for p in idea.hard)
       and not any("one-two" in p for p in idea.hard), idea.all)
good_one_two = play("Grant",
    S(B("pass", pass_to=P["Anderson"]), [R(P["Reid"], T("zone", "RIGHT_WING_FINAL_THIRD"))]),
    S(B("pass", pass_to=P["Grant"]), [R(P["Grant"], T("zone", "EDGE_OF_BOX_CENTRE"))]),
    S(B("shot"), [R(P["Reid"], T("zone", "FAR_POST"))]))
ball, shape, idea = run(ONE_TWO, good_one_two)
expect("one-two with a run to the edge of the box passes", not ball and not shape and not idea.hard, (ball, shape, idea.all))

THROUGH = "Our centre mid plays a through ball for the striker, who shoots from inside the box."
standing = play("Grant", S(B("through_ball", pass_to=P["Anderson"]), [R(P["Reid"], T("zone", "RIGHT_WING_FINAL_THIRD"))]), S(B("shot"), []))
_, shape, _ = run(THROUGH, standing)
expect("through ball to a player who isn't running is a hard problem", any("isn't running" in p for p in shape), shape)
good_through = play("Grant", S(B("through_ball", pass_to=P["Anderson"]), [R(P["Anderson"], T("behind_line"))]), S(B("shot"), [R(P["Reid"], T("zone", "FAR_POST"))]))
ball, shape, idea = run(THROUGH, good_through)
expect("through ball into a run behind the line passes", not ball and not shape and not idea.hard, (ball, shape, idea.all))

missing_player = play("Grant", S(B("pass", pass_to=P["Anderson"]), [R(P["Reid"], T("zone", "RIGHT_WING_FINAL_THIRD"))]), S(B("shot"), []))
_, _, idea = run("Our centre mid finds the striker who shoots, with the left back joining the attack.", missing_player)
expect("a named player who takes no part is a soft problem only", any("left back" in p for p in idea.soft) and not any("left back" in p for p in idea.hard), idea.all)
print(f"\n{sum(results)}/{len(results)} passed")
