from dataclasses import dataclass
from typing import Optional

from .schemas import FormationPlayer, PlayAction, PlayScript

PITCH_WIDTH = 1000
PITCH_HEIGHT = 700
TEAM_ONE_LAST_POSITION_ID = 11
BALL_ACTIONS = {"pass", "dribble", "shot"}


@dataclass
class Team:
    label: str
    players: list[FormationPlayer]
    attacks_left_goal: bool


def group_teams(players: list[FormationPlayer]) -> list[Team]:
    teams = []
    for label, members in (
        ("Team 1", [p for p in players if p.positionId <= TEAM_ONE_LAST_POSITION_ID]),
        ("Team 2", [p for p in players if p.positionId > TEAM_ONE_LAST_POSITION_ID]),
    ):
        if not members:
            continue
        mean_x = sum(p.x for p in members) / len(members)
        teams.append(Team(label=label, players=members, attacks_left_goal=mean_x > PITCH_WIDTH / 2))
    return teams


def _action_problems(action: PlayAction, player_ids: set[int], label: str) -> list[str]:
    problems = []
    if action.player_id not in player_ids:
        problems.append(f"{label}: unknown player_id {action.player_id}")
    if action.type in ("move", "dribble") and (action.x is None or action.y is None):
        problems.append(f"{label}: {action.type} needs x and y")
    if action.type == "pass":
        if action.target_player_id not in player_ids:
            problems.append(f"{label}: pass needs a valid target_player_id, got {action.target_player_id}")
        elif action.target_player_id == action.player_id:
            problems.append(f"{label}: player {action.player_id} passes to themselves")
    return problems


def find_rule_problems(script: PlayScript, players: list[FormationPlayer]) -> list[str]:
    player_ids = {p.id for p in players}
    if not script.steps:
        return ["the play has no steps"]
    if script.ball_start_player_id not in player_ids:
        return [f"ball_start_player_id {script.ball_start_player_id} is not a player"]

    problems: list[str] = []
    holder: Optional[int] = script.ball_start_player_id

    for step_number, step in enumerate(script.steps, start=1):
        label = f"step {step_number}"
        if step.duration_ms <= 0:
            problems.append(f"{label}: duration_ms must be positive")

        acted: set[int] = set()
        ball_action: Optional[PlayAction] = None
        for action in step.actions:
            action_problems = _action_problems(action, player_ids, label)
            if action_problems:
                problems.extend(action_problems)
                continue
            if action.player_id in acted:
                problems.append(f"{label}: player {action.player_id} has more than one action")
                continue
            acted.add(action.player_id)

            if action.type in BALL_ACTIONS:
                if ball_action is not None:
                    problems.append(f"{label}: more than one pass/dribble/shot")
                elif action.player_id != holder:
                    problems.append(f"{label}: player {action.player_id} can't {action.type}, player {holder} has the ball")
                else:
                    ball_action = action

        if ball_action is not None and ball_action.type == "pass":
            holder = ball_action.target_player_id
        elif ball_action is not None and ball_action.type == "shot":
            holder = None

    return problems
