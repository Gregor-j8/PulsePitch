import re
from dataclasses import dataclass, field
from typing import Optional

from .rules import TEAM_ONE_LAST_POSITION_ID
from .schemas import ExtractedIdea, FormationPlayer

ROLE_PATTERNS: list[tuple[str, set[str]]] = [
    (r"goal ?keeper|keeper|goalie|gk", {"GK"}),
    (r"right (?:full ?)?back|right wing ?back|rb|rwb", {"RB", "RWB"}),
    (r"left (?:full ?)?back|left wing ?back|lb|lwb", {"LB", "LWB"}),
    (r"cent(?:re|er) (?:back|half)|central defender|cb", {"CB"}),
    (r"(?:defensive|holding) mid(?:fielder)?|cdm|dm", {"CDM", "DM"}),
    (r"attacking mid(?:fielder)?|cam|am", {"CAM", "AM"}),
    (r"cent(?:re|er|ral) mid(?:fielder)?|cm", {"CM"}),
    (r"right mid(?:fielder)?|rm", {"RM"}),
    (r"left mid(?:fielder)?|lm", {"LM"}),
    (r"right winger|rw", {"RW"}),
    (r"left winger|lw", {"LW"}),
    (r"winger", {"RW", "LW"}),
    (r"striker|cent(?:re|er) forward|st|cf", {"ST", "CF"}),
]
EVENT_PATTERNS: list[tuple[str, str]] = [
    ("one_two", r"one two|1 2|give and go|wall pass"),
    ("third_man", r"third man"),
    ("overlap", r"overlap(?:s|ping|ped)?"),
    ("underlap", r"underlap(?:s|ping|ped)?"),
    ("cut_back", r"cut(?:s|ting)? (?:it |the ball )?back|cutback|pull(?:s|ing)? (?:it |the ball )?back"),
    ("cross", r"cross(?:es|ed|ing)?"),
    ("through_ball", r"through ?ball|through pass|(?:play|slide)(?:s|ing)? (?:him|her|them) through"),
    ("dribble", r"dribbl(?:e|es|ed|ing)|carr(?:y|ies|ied|ying) (?:it|the ball)|drives? (?:at|forward|inside)|runs? with the ball"),
    ("shot", r"shoot(?:s|ing)?|shot|finish(?:es|ing)?|scores?"),
    ("pass", r"pass(?:es|ed|ing)? (?:it |the ball )?(?:wide |back |forward |inside )?to|plays? (?:it|the ball) (?:in)?to"
             r"|finds|found|feeds|squares? (?:it )?to|lays? (?:it |the ball )?off (?:to|for)"),
]
PLACE_PATTERNS: list[tuple[str, str]] = [
    ("EDGE_OF_BOX", r"edge of the (?:box|area|penalty area|18)"),
    ("PENALTY_SPOT", r"penalty spot"),
    ("SIX_YARD_BOX", r"(?:six|6) yard (?:box|area)"),
    ("NEAR_POST", r"near post"),
    ("FAR_POST", r"(?:far|back) post"),
    ("BYLINE", r"by ?line|goal ?line|end ?line"),
    ("BOX", r"(?:in|into|inside) the (?:box|area|penalty area|18 yard box)"),
]
CLAUSE_BREAK = re.compile(r",|;|\.|\bthen\b|\band\b|\bwhile\b|\bbefore\b|\bafter\b")
RELATIVE_PRONOUN = re.compile(r"[,;.\s]*(?:who|he|she)\b")
OPPONENT_BEFORE =re.compile(r"\b(?:their|opposition|opposing|opponents?'?s?)\s+$")
ACTIONS_WITHOUT_PARTNER = {"dribble", "shot"}
PASS_KIND_EVENTS = {"pass", "cross", "cut_back", "through_ball"}


@dataclass
class Mention:
    phrase: str
    start: int
    end: int
    player_ids: list[int]


@dataclass
class IdeaEvent:
    action: str
    start: int = 0
    end: int = 0
    actor_ids: list[int] = field(default_factory=list)
    other_ids: list[int] = field(default_factory=list)
    place: Optional[str] = None
    receiver_place: Optional[str] = None
    other_end: int = 0


@dataclass
class IdeaFacts:
    mentions: list[Mention] = field(default_factory=list)
    events: list[IdeaEvent] = field(default_factory=list)
    source: str = "keywords"

    @property
    def is_empty(self) -> bool:
        return not self.mentions or not self.events


def _normalise(idea: str) -> str:
    return re.sub(r"[-_]", " ", idea.lower())


def _spans(text: str, pattern: str) -> list[tuple[int, int]]:
    return [(m.start(), m.end()) for m in re.finditer(rf"\b(?:{pattern})\b", text)]


def _overlaps(span: tuple[int, int], taken: list[tuple[int, int]]) -> bool:
    return any(span[0] < end and start < span[1] for start, end in taken)


def _find_mentions(text: str, players: list[FormationPlayer]) -> list[Mention]:
    mentions: list[Mention] = []
    taken: list[tuple[int, int]] = []
    for player in players:
        if player.name.isalpha() and len(player.name) >= 3:
            for span in _spans(text, re.escape(player.name.lower())):
                mentions.append(Mention(player.name, *span, [player.id]))
                taken.append(span)
    for pattern, roles in ROLE_PATTERNS:
        for span in _spans(text, pattern):
            if _overlaps(span, taken):
                continue
            taken.append(span)
            on_team_two = bool(OPPONENT_BEFORE.search(text[max(0, span[0] - 15):span[0]]))
            ids = [p.id for p in players
                   if (p.positionId > TEAM_ONE_LAST_POSITION_ID) == on_team_two and (p.role or "").upper() in roles]
            if ids:
                mentions.append(Mention(text[span[0]:span[1]], *span, ids))
    return sorted(mentions, key=lambda m: m.start)


def _find_events(text: str) -> list[IdeaEvent]:
    events: list[IdeaEvent] = []
    taken: list[tuple[int, int]] = []
    for action, pattern in EVENT_PATTERNS:
        for span in _spans(text, pattern):
            if not _overlaps(span, taken):
                taken.append(span)
                events.append(IdeaEvent(action, *span))
    return sorted(events, key=lambda e: e.start)


def _clause_of(position: int, breaks: list[int], length: int) -> tuple[int, int]:
    start = max((b for b in breaks if b <= position), default=0)
    end = min((b for b in breaks if b > position), default=length)
    return start, end


def extract_idea_facts(idea: str, players: list[FormationPlayer]) -> IdeaFacts:
    text = _normalise(idea)
    mentions = _find_mentions(text, players)
    events = _find_events(text)
    breaks = [m.start() for m in CLAUSE_BREAK.finditer(text)]

    previous_actor: list[int] = []
    for event in events:
        clause_start, clause_end = _clause_of(event.start, breaks, len(text))
        before = [m for m in mentions if clause_start <= m.start and m.end <= event.start]
        if not before and RELATIVE_PRONOUN.match(text, clause_start):
            before = [m for m in mentions if m.end <= clause_start]
        event.actor_ids = before[-1].player_ids if before else previous_actor
        if event.action not in ACTIONS_WITHOUT_PARTNER:
            after = [m for m in mentions if event.end <= m.start < clause_end and m.player_ids != event.actor_ids]
            event.other_ids = after[0].player_ids if after else []
            event.other_end = after[0].end if after else 0
        previous_actor = event.actor_ids

    for place, pattern in PLACE_PATTERNS:
        for span in _spans(text, pattern):
            clause = _clause_of(span[0], breaks, len(text))
            in_clause = [e for e in events if clause[0] <= e.start < clause[1]]
            if not in_clause:
                continue
            nearest = min(in_clause, key=lambda e: min(abs(e.start - span[1]), abs(span[0] - e.end)))
            about_receiver = nearest.action in PASS_KIND_EVENTS and nearest.other_ids and span[0] >= nearest.other_end
            if about_receiver and nearest.receiver_place is None:
                nearest.receiver_place = place
            elif not about_receiver and nearest.place is None:
                nearest.place = place
    return IdeaFacts(mentions=mentions, events=events)


def facts_from_extraction(answer: ExtractedIdea, players: list[FormationPlayer]) -> IdeaFacts:
    known = {p.id for p in players}
    mentions = [Mention(item.phrase, 0, 0, [item.player_id]) for item in answer.players if item.player_id in known]
    events = [
        IdeaEvent(item.action,
                  actor_ids=[item.actor_id] if item.actor_id in known else [],
                  other_ids=[item.other_player_id] if item.other_player_id in known else [],
                  place=item.place)
        for item in answer.events
    ]
    return IdeaFacts(mentions=mentions, events=events, source="ai")


PLACE_TEXT = {
    "EDGE_OF_BOX": "at the edge of the box (EDGE_OF_BOX_LEFT, EDGE_OF_BOX_CENTRE or EDGE_OF_BOX_RIGHT)",
    "PENALTY_SPOT": "at the PENALTY_SPOT",
    "SIX_YARD_BOX": "in the SIX_YARD_BOX",
    "NEAR_POST": "at the NEAR_POST",
    "FAR_POST": "at the FAR_POST",
    "BYLINE": "at the byline (BYLINE_LEFT or BYLINE_RIGHT)",
    "BOX": "inside the box",
}
EVENT_TEXT = {
    "overlap": "{actor} overlaps {other}: he runs beyond him without the ball, then receives a pass",
    "underlap": "{actor} underlaps {other}: he runs beyond him on the inside, then receives a pass",
    "one_two": "{actor} plays a one-two with {other}: he passes to him, runs, and gets it straight back",
    "third_man": "{actor} makes a third-man run and receives the ball from the second passer",
    "dribble": "{actor} dribbles",
    "pass": "{actor} passes to {other}",
    "cross": "{actor} crosses to {other}",
    "cut_back": "{actor} cuts it back to {other}",
    "through_ball": "{actor} plays a through ball to {other}",
    "shot": "{actor} shoots",
}


def name_players(ids: list[int], players: list[FormationPlayer], with_ids: bool = True) -> str:
    if not ids:
        return "a teammate"
    by_id = {p.id: p for p in players}
    names = [f"{by_id[pid].name} ({pid})" if with_ids else by_id[pid].name for pid in ids if pid in by_id]
    return " or ".join(names)


def describe_event(event: IdeaEvent, players: list[FormationPlayer], with_ids: bool = True) -> str:
    text = EVENT_TEXT[event.action].format(actor=name_players(event.actor_ids, players, with_ids),
                                           other=name_players(event.other_ids, players, with_ids))
    if event.place:
        text = f"{text} {PLACE_TEXT[event.place]}"
    if event.receiver_place:
        text = f"{text}, who arrives {PLACE_TEXT[event.receiver_place]}"
    return text


def describe_facts(facts: IdeaFacts, players: list[FormationPlayer], with_ids: bool = True) -> list[str]:
    lines = list(dict.fromkeys(f"{m.phrase} = {name_players(m.player_ids, players, with_ids)}" for m in facts.mentions))
    lines += [f"{n}. {describe_event(e, players, with_ids)}" for n, e in enumerate(facts.events, start=1)]
    return lines
