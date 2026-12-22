import json

from .rules import PITCH_HEIGHT, PITCH_WIDTH, Team
from .schemas import GeneratePlayRequest

SYSTEM_PROMPT = f"""You are a soccer tactics coach who designs set plays and attacking or defending patterns.
You answer with a single JSON object that matches the given schema and nothing else.

The pitch:
- x runs from 0 (left goal line) to {PITCH_WIDTH} (right goal line).
- y runs from 0 (top touchline) to {PITCH_HEIGHT} (bottom touchline).
- The goals are centred at (0, {PITCH_HEIGHT // 2}) and ({PITCH_WIDTH}, {PITCH_HEIGHT // 2}).

A play is a list of steps that happen one after another. In each step:
- Every player can have at most one action.
- "move": the player runs to (x, y) without the ball.
- "dribble": the player with the ball carries it to (x, y).
- "pass": the player with the ball passes to target_player_id. The ball arrives where the receiver ends the step,
  so a receiver who also runs in that step gets a pass into space.
- "shot": the player with the ball shoots at the goal their team attacks.
- At most one pass, dribble or shot happens per step, and only the player who has the ball can do it.
- Players without an action stand still.

Make it realistic: move both teams. Attackers make supporting runs and defenders react to the ball.
Use the exact player ids you are given. Give every step a short description a player could follow."""


def _describe_teams(teams: list[Team]) -> str:
    lines = []
    for team in teams:
        direction = "attacks the LEFT goal (x=0)" if team.attacks_left_goal else f"attacks the RIGHT goal (x={PITCH_WIDTH})"
        lines.append(f"{team.label} {direction}:")
        for p in team.players:
            lines.append(f"  id={p.id} name={p.name} role={p.role or '?'} start=({p.x:.0f}, {p.y:.0f})")
    return "\n".join(lines)


def build_user_prompt(request: GeneratePlayRequest, teams: list[Team]) -> str:
    sections = [f"Players on the pitch:\n{_describe_teams(teams)}", f"Play idea: {request.idea}"]

    if request.previous_script is not None:
        sections.append("Your previous version of this play:\n" + json.dumps(request.previous_script.model_dump(), indent=2))
        sections.append(f"Coach feedback to apply: {request.feedback or '(none given)'}")
        sections.append("Return the complete revised play, not only the changes.")

    return "\n\n".join(sections)
