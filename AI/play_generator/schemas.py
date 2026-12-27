from typing import Literal, Optional

from pydantic import BaseModel

ZoneName = Literal[
    "LEFT_WING_DEFENSIVE_THIRD", "LEFT_HALF_SPACE_DEFENSIVE_THIRD", "CENTRE_DEFENSIVE_THIRD",
    "RIGHT_HALF_SPACE_DEFENSIVE_THIRD", "RIGHT_WING_DEFENSIVE_THIRD",
    "LEFT_WING_MIDDLE_THIRD", "LEFT_HALF_SPACE_MIDDLE_THIRD", "CENTRE_MIDDLE_THIRD",
    "RIGHT_HALF_SPACE_MIDDLE_THIRD", "RIGHT_WING_MIDDLE_THIRD",
    "LEFT_WING_FINAL_THIRD", "LEFT_HALF_SPACE_FINAL_THIRD", "CENTRE_FINAL_THIRD",
    "RIGHT_HALF_SPACE_FINAL_THIRD", "RIGHT_WING_FINAL_THIRD",
    "EDGE_OF_BOX_LEFT", "EDGE_OF_BOX_CENTRE", "EDGE_OF_BOX_RIGHT",
    "PENALTY_SPOT", "SIX_YARD_BOX", "NEAR_POST", "FAR_POST", "BYLINE_LEFT", "BYLINE_RIGHT",
]

TargetKind = Literal["zone", "beyond", "near", "goal_side_of", "press", "between", "behind_line"]


class FormationPlayer(BaseModel):
    id: int
    positionId: int
    name: str
    role: Optional[str] = None
    color: str
    x: float
    y: float


class Target(BaseModel):
    kind: TargetKind
    zone: Optional[ZoneName]
    relative_to_id: Optional[int]
    second_player_id: Optional[int]


PassKind = Literal["pass", "cross", "cut_back", "through_ball"]
IdeaAction = Literal["overlap", "underlap", "one_two", "third_man", "dribble", "pass", "cross", "cut_back",
                     "through_ball", "shot"]
IdeaPlace = Literal["EDGE_OF_BOX", "PENALTY_SPOT", "SIX_YARD_BOX", "NEAR_POST", "FAR_POST", "BYLINE", "BOX"]


class BallPlan(BaseModel):
    action: Literal["hold", "dribble", "pass", "cross", "cut_back", "through_ball", "shot"]
    to: Optional[Target]
    pass_to: Optional[int]


class Run(BaseModel):
    player_id: int
    to: Target


class ZoneStep(BaseModel):
    duration_ms: int
    description: str
    plan: str
    ball: BallPlan
    runs: list[Run]


class ZonePlay(BaseModel):
    name: str
    description: str
    opening: str
    ball_start_player_id: int
    steps: list[ZoneStep]


class DefenseMove(BaseModel):
    player_id: int
    to: Target


class DefenseStep(BaseModel):
    plan: str
    moves: list[DefenseMove]


class DefensePlan(BaseModel):
    steps: list[DefenseStep]


class PlayAction(BaseModel):
    type: Literal["move", "pass", "dribble", "shot"]
    player_id: int
    target_player_id: Optional[int] = None
    x: Optional[float] = None
    y: Optional[float] = None
    pass_kind: Optional[PassKind] = None


class PlayStep(BaseModel):
    duration_ms: int
    description: str
    support_runs: str
    actions: list[PlayAction]
    ball_holder_after: Optional[int]


class PlayScript(BaseModel):
    name: str
    description: str
    ball_start_player_id: int
    steps: list[PlayStep]


class GeneratePlayRequest(BaseModel):
    idea: str
    players: list[FormationPlayer]
    previous_plan: Optional[ZonePlay] = None
    feedback: Optional[str] = None


class GeneratePlayResponse(BaseModel):
    script: PlayScript
    plan: ZonePlay
    attempts: int
    defense_attempts: int
    auto_filled: list[str]
    understood: list[str]
    ball_path_from_idea: bool


class ExtractedPlayer(BaseModel):
    phrase: str
    player_id: int


class ExtractedEvent(BaseModel):
    action: IdeaAction
    actor_id: Optional[int]
    other_player_id: Optional[int]
    place: Optional[IdeaPlace]


class ExtractedIdea(BaseModel):
    players: list[ExtractedPlayer]
    events: list[ExtractedEvent]


class FillStep(BaseModel):
    duration_ms: int
    description: str
    plan: str
    runs: list[Run]


class PlayFill(BaseModel):
    name: str
    description: str
    steps: list[FillStep]
