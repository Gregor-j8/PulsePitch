import json
from typing import Optional

from .rules import Team
from .schemas import GeneratePlayRequest, PlayScript, Target, ZonePlay
from .zones import zone_of

ZONE_GUIDE = """Where players go is never written as coordinates. Every dribble and every run has a "to" target.

Zones are named from the ATTACKING team's point of view, facing the goal it attacks:
- Thirds, from its own goal forward: DEFENSIVE_THIRD, MIDDLE_THIRD, FINAL_THIRD.
- Lanes, from its left touchline to its right: LEFT_WING, LEFT_HALF_SPACE, CENTRE, RIGHT_HALF_SPACE, RIGHT_WING.
- A grid zone is LANE_THIRD, for example RIGHT_WING_FINAL_THIRD or CENTRE_MIDDLE_THIRD.
- Spots around the goal being attacked: EDGE_OF_BOX_LEFT, EDGE_OF_BOX_CENTRE, EDGE_OF_BOX_RIGHT, PENALTY_SPOT,
  SIX_YARD_BOX, NEAR_POST (the post on the ball's side), FAR_POST, BYLINE_LEFT, BYLINE_RIGHT (by the goal line,
  wide of the six-yard box, for cut-backs).

Target kinds:
- zone: go to a zone. Set zone; leave relative_to_id and second_player_id null.
- beyond: run past a TEAMMATE toward goal, on his outside: overlaps, underlaps, running past the ball carrier.
- near: come close to a TEAMMATE to support him or offer a short pass.
- goal_side_of: mark an OPPONENT by standing between him and your own goal.
- press: close down the OPPONENT who has the ball.
- between: stand between relative_to_id and second_player_id, for example to cut a passing lane.
- behind_line: attackers only; run in behind the other team's last defender.
For every kind except zone, set relative_to_id to the OTHER player the mover is placed relative to (never the mover
himself), set second_player_id for between, and leave zone null.
Prefer a relation whenever the idea describes a player relative to someone else."""

PATTERN_GUIDE = """Common patterns. When the idea names one, play it exactly like this:
- Overlap: the player being overlapped has the ball first, so he is ball_start_player_id or receives it before the
  overlap. The overlapping teammate is in runs with "beyond" him, running past him on the outside without the ball.
  Then the ball is passed to the overlapper: into his run in the same step, or once he has arrived in the next step.
- Underlap: the same as an overlap, but the runner goes past him on the inside.
- Give-and-go (one-two): A passes to B. In the next step A runs past his marker while B passes straight back into
  his run.
- Third-man run: A passes to B. In the next step C runs in behind while B passes on into C's run.
- Cross: a wide player in the final third uses "cross" to a teammate attacking NEAR_POST, FAR_POST, SIX_YARD_BOX or
  PENALTY_SPOT. That teammate runs into the box in the same step as the cross or the step before.
- Cut-back: a wide player dribbles to BYLINE_LEFT or BYLINE_RIGHT, then in the next step uses "cut_back" to a
  teammate arriving at the PENALTY_SPOT.
- Through ball: a teammate runs behind_line and, in the same step, the ball carrier uses "through_ball" to him."""

SYSTEM_PROMPT = f"""You are a soccer tactics coach who designs attacking plays.
You answer with a single JSON object that matches the given schema and nothing else.

The coach coaches Team 1. In the idea, "we", "us" and "our" mean Team 1; "they", "them" and "their" mean Team 2.

You only plan the attack: the team of the player who has the ball at the start.
Another coach plans the defending team afterwards, so never give runs to players on the other team.

A play is a list of steps that happen one after another.

Who has the ball (the most important rule):
- Before choosing ball_start_player_id, write "opening": one sentence, read from the idea, on who has the ball when
  the play starts and why. The first player the idea names is not always the one with the ball: in an overlap it is
  the player being overlapped, or a teammate who passes to him, never the overlapper.
  For example: "The centre-mid has the ball, because the play starts with his pass into the striker."
- ball_start_player_id is the player your opening names. He has the ball at the start.
- After a pass, the receiver has the ball from the next step on. You never write who has the ball; it follows
  from ball_start_player_id and the passes.
- After a shot nobody has the ball, so the shot is the last step.

Each step is one moment of the play. The ball action of a step belongs to whoever has the ball when the step starts.
A player who receives the ball in a step acts with it in the next step, so if a step's description says someone
receives the ball and then crosses or shoots, that cross or shot is the next step. In each step:
- "ball" is what the player who has the ball does, exactly one action:
  - "hold": he keeps the ball where he is.
  - "dribble": he carries the ball to "to". beyond and behind_line are runs without the ball, so never dribble with
    them.
  - "pass": he passes to pass_to, a teammate. The ball arrives where the receiver ends this step, so a receiver who
    runs in the same step gets the pass into his run.
  - "cross": from a wing in the final third, outside the width of the box, forward into the box to pass_to.
  - "cut_back": from the byline (BYLINE_LEFT or BYLINE_RIGHT) backwards to pass_to, who is arriving in the box.
  - "through_ball": into the run of pass_to, who runs behind_line in the same step.
  - "shot": he shoots at the goal his team attacks.
  Set "to" only for dribble, and pass_to only for pass, cross, cut_back and through_ball; leave them null otherwise.
  When the idea says one player crosses and another shoots, the cross to the shooter is one step and his shot is
  the next.
- "runs" are runs without the ball by his teammates, each to a "to" target. Never put the player who has the ball
  in runs. Each player runs at most once per step; players without a run stand still.
- A long run can carry on over several steps.

{ZONE_GUIDE}

{PATTERN_GUIDE}

Follow the coach's idea first: the players, passes and runs it names must happen as described.
Football is a team game, so make it look like one. Unless the idea says otherwise, in every step:
- Teammates of the ball carrier make runs that fit the play: supporting angles, overlaps, runs in behind,
  dropping to receive, or filling the space a teammate left. Don't leave the ball carrier on his own.
- Spread the ball around the team when the idea allows it, rather than one player dribbling the whole way.
- Crosses come from wide areas near the goal line; shots come from in or around the box.

Plan every step in its "plan" field before writing its ball action and runs, in one plain sentence that names who
has the ball, what he does with it and who runs where, for example: "The centre-mid passes to the striker, who
drops near him, while the winger runs in behind."
At least one teammate of the ball carrier must run. Then write the ball action and the runs that carry out that
plan, with a run for every runner you named.
Use the exact player ids you are given. Give every step a short description a player could follow."""

DEFENSE_SYSTEM_PROMPT = f"""You are a soccer tactics coach who plans how a team defends against an attacking play.
The attack is already decided and will not change. You answer with a single JSON object that matches the given
schema and nothing else.

The coach coaches Team 1. In the idea, "we", "us" and "our" mean Team 1; "they", "them" and "their" mean Team 2.

Write exactly one defense step for each attack step, in the same order.
In each defense step:
- plan: who presses the ball, who tracks which runner, who covers the space behind, and how the line shifts.
- moves: where each defender you named goes during that step. Only move players on the defending team.
  Every defender has at most one move per step; defenders without a move stand still. At least one must move.

{ZONE_GUIDE}
Remember the zones are named from the ATTACKING team's view, so FINAL_THIRD and the box spots are around the goal
you defend. Defenders mostly use press, goal_side_of and between; use zones for covering space.

Follow anything the coach's idea says about the defending team first. Otherwise defend sensibly:
- The nearest defender presses the ball carrier.
- Mark dangerous runners goal-side, especially runs in behind and into the box.
- Keep the team compact and shift across toward the ball.
Use the exact player ids you are given."""


PASS_VERBS = {"pass": "passes to", "cross": "crosses to", "cut_back": "cuts the ball back to",
              "through_ball": "plays a through ball to"}

EXTRACT_SYSTEM_PROMPT = """You read a soccer coach's play idea and list who it involves and what happens, in order.
You answer with a single JSON object that matches the given schema and nothing else.

The coach coaches Team 1. In the idea, "we", "us" and "our" mean Team 1; "they", "them" and "their" mean Team 2.

- players: every player the idea refers to, with the words the idea uses for him and his id.
- events: the actions the idea describes, in the order they happen. actor_id is the player who does it.
  other_player_id is the teammate involved: the player overlapped, the one-two partner, or whoever receives the pass,
  cross, cut-back or through ball; otherwise null. place is where it happens if the idea says so, otherwise null.
Only list what the idea says. Don't add actions it doesn't mention."""


def build_extract_prompt(request: GeneratePlayRequest, teams: list[Team]) -> str:
    return f"Players on the pitch:\n{_describe_teams(teams, teams[0])}\n\nPlay idea: {request.idea}"


def _describe_teams(teams: list[Team], view_team: Team) -> str:
    lines = [f"Every zone below is named from {view_team.label}'s point of view, facing the goal it attacks."]
    for team in teams:
        lines.append(f"{team.label}:")
        for p in team.players:
            lines.append(f"  id={p.id} name={p.name} role={p.role or '?'} zone={zone_of((p.x, p.y), view_team)}")
    return "\n".join(lines)


def build_user_prompt(request: GeneratePlayRequest, teams: list[Team], previous_plan: Optional[ZonePlay] = None,
                      idea_lines: Optional[list[str]] = None, idea_lines_are_guess: bool = False) -> str:
    sections = [f"Players on the pitch:\n{_describe_teams(teams, teams[0])}", f"Play idea: {request.idea}"]
    if idea_lines and idea_lines_are_guess:
        sections.append("A guess at what the idea means. Use it only as a guide; the play idea itself comes first:\n"
                        + "\n".join(f"- {line}" for line in idea_lines))
    elif idea_lines:
        sections.append("What the idea says, read from it before you plan. Use these players, and make these actions "
                        "happen in this order:\n" + "\n".join(f"- {line}" for line in idea_lines))

    if previous_plan is not None:
        sections.append("Your previous version of this play:\n" + json.dumps(previous_plan.model_dump(), indent=2))
        sections.append(f"Coach feedback to apply: {request.feedback or '(none given)'}")
        sections.append("The coach's feedback overrides the play idea and the list above wherever they disagree.")
        sections.append("Return the complete revised play, not only the changes.")

    return "\n\n".join(sections)


def _describe_target(target: Optional[Target]) -> str:
    if target is None:
        return ""
    if target.kind == "zone":
        return f" to {target.zone}"
    if target.kind == "behind_line":
        return " in behind the defensive line"
    if target.kind == "between":
        return f" between players {target.relative_to_id} and {target.second_player_id}"
    return f" {target.kind.replace('_', ' ')} player {target.relative_to_id}"


def _describe_attack(plan: ZonePlay, resolved: PlayScript, attacking_team: Team) -> str:
    lines = []
    holder = plan.ball_start_player_id
    for step_number, (step, resolved_step) in enumerate(zip(plan.steps, resolved.steps), start=1):
        holder_text = f"player {holder} has the ball" if holder is not None else "nobody has the ball"
        lines.append(f"Step {step_number}: {step.description} ({holder_text} at the start)")
        targets = {run.player_id: run.to for run in step.runs}
        if holder is not None and step.ball.action == "dribble":
            targets[holder] = step.ball.to
        for action in resolved_step.actions:
            if action.type in ("move", "dribble") and action.x is not None:
                verb = "runs" if action.type == "move" else "dribbles"
                end_zone = zone_of((action.x, action.y), attacking_team)
                lines.append(f"  player {action.player_id} {verb}{_describe_target(targets.get(action.player_id))} "
                             f"(ends in {end_zone})")
            elif action.type == "pass":
                verb = PASS_VERBS.get(action.pass_kind or "pass", "passes to")
                lines.append(f"  player {action.player_id} {verb} player {action.target_player_id}")
            elif action.type == "shot":
                lines.append(f"  player {action.player_id} shoots")
        holder = resolved_step.ball_holder_after
    return "\n".join(lines)


def build_defense_prompt(request: GeneratePlayRequest, teams: list[Team], plan: ZonePlay, resolved: PlayScript,
                         attacking_team: Team, defending_team: Team) -> str:
    defender_ids = ", ".join(str(p.id) for p in defending_team.players)
    attacker_ids = ", ".join(str(p.id) for p in attacking_team.players)
    return "\n\n".join([
        f"Players on the pitch:\n{_describe_teams(teams, attacking_team)}",
        f"Play idea: {request.idea}",
        f"The attacking play by {attacking_team.label} ({len(plan.steps)} steps):\n{_describe_attack(plan, resolved, attacking_team)}",
        f"You plan the defense for {defending_team.label}. Your defenders, the only players you move: ids {defender_ids}. "
        f"The attackers, the players you press, mark goal_side_of or stand between: ids {attacker_ids}. "
        f"Write exactly {len(plan.steps)} defense steps.",
    ])


def build_repair_prompt(problems: list[str]) -> str:
    problem_lines = "\n".join(f"- {problem}" for problem in problems)
    return (
        "That play breaks the rules:\n"
        f"{problem_lines}\n\n"
        "Walk through the steps again tracking who has the ball, fix every problem, "
        "and return the complete corrected play."
    )


def build_defense_repair_prompt(problems: list[str]) -> str:
    problem_lines = "\n".join(f"- {problem}" for problem in problems)
    return (
        "That defense plan breaks the rules:\n"
        f"{problem_lines}\n\n"
        "Fix every problem and return the complete corrected defense plan, one step per attack step."
    )


FILL_SYSTEM_PROMPT = f"""You are a soccer tactics coach. The coach's idea already decides where the ball goes in every
step: who has it, what he does with it, and a few fixed runs. You add the rest of the team's movement so the play
looks like a real team move. You answer with a single JSON object that matches the given schema and nothing else.

The coach coaches Team 1. In the idea, "we", "us" and "our" mean Team 1; "they", "them" and "their" mean Team 2.

Write exactly one entry in steps for each step you are given, in the same order. In each step:
- duration_ms: how long the step takes.
- description: a short instruction players could follow, covering the ball action, the fixed runs and your runs.
- plan: one plain sentence naming who runs where.
- runs: extra runs without the ball by teammates of the ball carrier, each to a "to" target. Never include the
  player who has the ball, players who already have a fixed run in that step, or players on the other team.

{ZONE_GUIDE}

Make it look like a team: supporting angles, runs in behind, players filling the space a teammate left, and
teammates attacking the box when the ball goes wide. At least one extra teammate runs in every step.
Use the exact player ids you are given."""


def build_fill_prompt(request: GeneratePlayRequest, teams: list[Team], skeleton_lines: list[str]) -> str:
    return "\n\n".join([
        f"Players on the pitch:\n{_describe_teams(teams, teams[0])}",
        f"Play idea: {request.idea}",
        f"The ball's path, already decided ({len(skeleton_lines)} steps):\n" + "\n".join(skeleton_lines),
        f"Write exactly {len(skeleton_lines)} steps.",
    ])


def build_fill_repair_prompt(problems: list[str]) -> str:
    problem_lines = "\n".join(f"- {problem}" for problem in problems)
    return (
        "Those runs break the rules:\n"
        f"{problem_lines}\n\n"
        "Fix every problem and return the complete answer, one entry per step."
    )
