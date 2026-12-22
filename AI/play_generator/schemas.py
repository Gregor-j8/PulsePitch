from typing import Literal, Optional

from pydantic import BaseModel


class FormationPlayer(BaseModel):
    id: int
    positionId: int
    name: str
    role: Optional[str] = None
    color: str
    x: float
    y: float


class PlayAction(BaseModel):
    type: Literal["move", "pass", "dribble", "shot"]
    player_id: int
    target_player_id: Optional[int] = None
    x: Optional[float] = None
    y: Optional[float] = None


class PlayStep(BaseModel):
    duration_ms: int
    description: str
    actions: list[PlayAction]


class PlayScript(BaseModel):
    name: str
    description: str
    ball_start_player_id: int
    steps: list[PlayStep]


class GeneratePlayRequest(BaseModel):
    idea: str
    players: list[FormationPlayer]
    previous_script: Optional[PlayScript] = None
    feedback: Optional[str] = None


class GeneratePlayResponse(BaseModel):
    script: PlayScript
