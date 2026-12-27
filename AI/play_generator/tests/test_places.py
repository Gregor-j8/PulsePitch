from pathlib import Path
import json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
FIXTURE = Path(__file__).resolve().parent / "fixtures" / "formation.json"
from play_generator.schemas import FormationPlayer
from play_generator.idea_facts import extract_idea_facts, describe_facts
from play_generator.skeleton import build_skeleton, describe_skeleton
players = [FormationPlayer(**p) for p in json.loads(FIXTURE.read_text())]
passed = 0
def check(name, idea, expect_events, expect_skeleton_contains):
    global passed
    facts = extract_idea_facts(idea, players)
    got = [(e.action, e.actor_ids, e.other_ids, e.place, e.receiver_place) for e in facts.events]
    skeleton = build_skeleton(facts, players)
    lines = describe_skeleton(skeleton, players) if skeleton else ["NO SKELETON"]
    ok = got == expect_events and all(any(t in l for l in lines) for t in expect_skeleton_contains)
    passed += ok
    print("PASS" if ok else "FAIL", name)
    if not ok:
        print("  events:", got); print("  ", describe_facts(facts, players))
    for l in lines: print("    ", l)
check("A3 cut-back: penalty spot belongs to the striker",
      "Our right winger dribbles to the byline and cuts it back to the striker at the penalty spot, who shoots.",
      [("dribble", [185], [], "BYLINE", None), ("cut_back", [185], [186], None, "PENALTY_SPOT"), ("shot", [186], [], None, None)],
      ["Reid (185) cuts the ball back to Anderson", "Anderson (186) runs to PENALTY_SPOT"])
check("A5 left back passes + far post belongs to the striker",
      "Our left back passes to the left winger, who dribbles forward and crosses to the striker at the far post. The striker scores.",
      [("pass", [181], [187], None, None), ("dribble", [187], [], None, None), ("cross", [187], [186], None, "FAR_POST"), ("shot", [186], [], None, None)],
      ["Bennett (181) passes to Wilson", "Anderson (186) runs to FAR_POST"])
check("place before the receiver still belongs to the passer",
      "Our right winger at the byline cuts it back to the striker, who shoots.",
      [("cut_back", [185], [186], "BYLINE", None), ("shot", [186], [], None, None)], ["cuts the ball back to Anderson"])
check("one-two shot place unchanged",
      "Our centre mid plays a one two with the striker and shoots from the edge of the box.",
      [("one_two", [183], [186], None, None), ("shot", [183], [], "EDGE_OF_BOX", None)], ["Grant (183) runs to EDGE_OF_BOX_CENTRE"])
check("through pass is still a through ball, not a pass",
      "Our centre mid plays a through pass to the striker, who shoots.",
      [("through_ball", [183], [186], None, None), ("shot", [186], [], None, None)], ["plays a through ball to Anderson"])
check("finds = pass",
      "Our centre mid finds the striker, who shoots.",
      [("pass", [183], [186], None, None), ("shot", [186], [], None, None)], ["Grant (183) passes to Anderson"])
print(f"{passed}/6 passed")
