from pathlib import Path
import json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
FIXTURE = Path(__file__).resolve().parent / "fixtures" / "formation.json"
from play_generator.schemas import FormationPlayer
from play_generator.idea_facts import extract_idea_facts
from play_generator.skeleton import build_skeleton, describe_skeleton, skeleton_to_play
from play_generator.resolve import resolve_attack
from play_generator.rules import find_rule_problems
from play_generator.football_rules import find_pass_shape_problems
from play_generator.idea_check import check_against_idea
players = [FormationPlayer(**p) for p in json.loads(FIXTURE.read_text())]
results = []
for idea, expect_skeleton in [
    ("Our right back overlaps the right winger down the touchline, gets the ball wide and crosses for the striker to shoot.", True),
    ("Our centre mid plays a one-two with the striker, then runs onto the return pass and shoots from the edge of the box.", True),
    ("Our left winger dribbles to the byline and cuts it back for the centre mid arriving at the penalty spot to shoot.", True),
    ("Our centre mid plays a through ball for the striker, who shoots from inside the box.", True),
    ("Our right winger crosses for the striker to shoot.", True),
    ("Our centre mid crosses for the striker to shoot.", True),
    ("The winger crosses for the striker.", False),
    ("Build up from the back and switch play to the other side.", False),
]:
    facts = extract_idea_facts(idea, players)
    skeleton = build_skeleton(facts, players)
    print(("SKELETON" if skeleton else "AI PATH ") + " | " + idea)
    ok = (skeleton is not None) == expect_skeleton
    if skeleton:
        for line in describe_skeleton(skeleton, players):
            print("    " + line)
        plan = skeleton_to_play(skeleton)
        for step in plan.steps:
            step.duration_ms = 1500
        resolved, placement = resolve_attack(plan, players)
        hard = placement + find_rule_problems(resolved, players).hard + find_pass_shape_problems(resolved, players) \
            + check_against_idea(facts, plan, resolved, players).hard
        print("    hard problems:", hard or "none")
        ok = ok and not hard
    results.append(ok)
    print("    ->", "PASS" if ok else "FAIL")
print(f"{sum(results)}/{len(results)} passed")
