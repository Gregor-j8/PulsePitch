from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
FIXTURE = Path(__file__).resolve().parent / "fixtures" / "formation.json"
from play_generator.schemas import FormationPlayer, PlayScript
from play_generator.rules import find_rule_problems
from play_generator.prompt import build_repair_prompt

P = lambda i, pos, x, y: FormationPlayer(id=i, positionId=pos, name=str(pos), color="#000", x=x, y=y)
players = [P(1, 1, 920, 344), P(2, 2, 800, 122), P(3, 10, 350, 316), P(12, 12, 65, 350)]
mv = lambda pid, x=100, y=100: {"type": "move", "player_id": pid, "x": x, "y": y}
dr = lambda pid, x=100, y=100: {"type": "dribble", "player_id": pid, "x": x, "y": y}
ps = lambda pid, to: {"type": "pass", "player_id": pid, "target_player_id": to}
sh = lambda pid: {"type": "shot", "player_id": pid}
plain = lambda actions, after: {"duration_ms": 1000, "description": "", "support_runs": "", "defensive_reactions": "", "actions": actions, "ball_holder_after": after}
step = lambda actions, after: plain(actions + [mv(1, 900, 300), mv(12, 100, 300)], after)

def check(name, steps, expect, start=2):
    script = PlayScript.model_validate({"name": name, "description": "", "ball_start_player_id": start, "steps": steps})
    problems = find_rule_problems(script, players)
    got = "hard" if problems.hard else "soft" if problems.soft else "ok"
    status = "PASS" if got == expect else "FAIL"
    print(f"{status} {name}: expected {expect}, got {got} {problems.all or ''}")
    return problems.all

check("valid pass, run, shot", [step([ps(2, 3), mv(3, 400, 300)], 3), step([dr(3)], 3), step([sh(3)], None)], "ok")
check("carry then pass in one step", [step([dr(2), ps(2, 3)], 3)], "ok")
check("carry then shot in one step", [step([dr(2), sh(2)], None)], "ok")
check("non-holder dribbles (the real model bug)", [step([dr(3)], 3)], "hard")
check("wrong ball_holder_after is auto-corrected", [step([ps(2, 3)], 2)], "ok")
check("move + pass by same player", [step([mv(2), ps(2, 3)], 3)], "hard")
check("pass + shot by same player", [step([ps(2, 3), sh(2)], None)], "hard")
check("ball action after shot", [step([sh(2)], None), step([dr(3)], None)], "hard")
check("runs off the pitch", [step([mv(3, 990, 300)], 2)], "hard")
check("runs to the touchline edge", [step([mv(3, 961, 43)], 2)], "ok")
check("no supporting run", [plain([ps(2, 3), mv(12, 100, 300)], 3)], "soft")
check("no defensive reaction (now the defense call's job)", [plain([ps(2, 3), mv(1, 900, 300)], 3)], "ok")
bad = check("two moves by one player", [step([mv(3), mv(3)], 2)], "hard")
print("\n--- repair prompt sent to the model ---\n" + build_repair_prompt(bad))

from play_generator.shape import fill_team_shape
P2 = players + [P(4, 4, 700, 500), P(13, 13, 200, 200)]
script = PlayScript.model_validate({"name": "s", "description": "", "ball_start_player_id": 2, "steps": [
    plain([dr(2, 600, 122), ps(2, 3), mv(3, 300, 300)], 3)]})
filled = fill_team_shape(script, P2)
print("--- shape fill (ball 800,122 -> receiver 3 at 300,300) ---")
for a in filled.steps[0].actions:
    print("  ", a.type, a.player_id, a.x, a.y)
