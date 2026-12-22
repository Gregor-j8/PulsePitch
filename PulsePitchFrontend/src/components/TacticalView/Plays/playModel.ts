import { produce } from 'immer';
import {
  PlayersInFormationDTO,
  WalkthroughTimelineDTO,
  KeyframeDTO,
  BallKeyframeDTO,
  WalkthroughEventDTO,
} from '../../../types';

export const FIELD_WIDTH = 1000;
export const FIELD_HEIGHT = 700;
export const DEFAULT_STEP_MS = 3000;
export const MIN_STEP_MS = 500;
export const PLAY_SCHEMA_VERSION = 2;
export const SETUP_STAGE = -1;
export const BALL_START: Point = { x: 500, y: 350 };
export const BALL_HOLDER_OFFSET: Point = { x: 16, y: 14 };
export const NOTE_EVENT_TYPE = 'note';

const PITCH_VIEWBOX = { minX: -5, width: 130, height: 80 };
const SIX_YARD_BOX = { depth: 6, top: 30, bottom: 50, pitchLength: 120 };

export interface Point {
  x: number;
  y: number;
}

export interface Snapshot {
  players: Record<number, Point>;
  ball: Point;
  ballHolderId: number | null;
}

export type BallAction = 'dribble' | 'pass' | 'shot';
export const BALL_ACTIONS: BallAction[] = ['dribble', 'pass', 'shot'];

export interface PlayStepDraft {
  durationMs: number;
  end: Snapshot;
  curves: Record<number, Point>;
  ballActionOverride: BallAction | null;
  note: string;
}

export interface PlayDraft {
  start: Snapshot;
  steps: PlayStepDraft[];
}

export interface PlayFrame {
  snapshot: Snapshot;
  stepIndex: number;
  progress: number;
  ballAction: BallAction | null;
}

export type EntityTarget = number | 'ball';
export type TeamKey = 'A' | 'B';
export type TeamFilter = 'both' | TeamKey;

const TEAM_A_LAST_POSITION_ID = 11;

export const teamOfPlayer = (player: PlayersInFormationDTO): TeamKey => {
  return player.positionId <= TEAM_A_LAST_POSITION_ID ? 'A' : 'B';
};

const isSamePoint = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;

const lerp = (from: Point, to: Point, progress: number): Point => ({
  x: from.x + (to.x - from.x) * progress,
  y: from.y + (to.y - from.y) * progress,
});

const clampToField = (point: Point): Point => ({
  x: Math.min(FIELD_WIDTH, Math.max(0, point.x)),
  y: Math.min(FIELD_HEIGHT, Math.max(0, point.y)),
});

export const heldBallPoint = (holder: Point): Point =>
  clampToField({ x: holder.x + BALL_HOLDER_OFFSET.x, y: holder.y + BALL_HOLDER_OFFSET.y });

export const pointOnRun = (from: Point, to: Point, curve: Point | undefined, progress: number): Point => {
  if (!curve) return lerp(from, to, progress);
  const remaining = 1 - progress;
  return {
    x: remaining * remaining * from.x + 2 * remaining * progress * curve.x + progress * progress * to.x,
    y: remaining * remaining * from.y + 2 * remaining * progress * curve.y + progress * progress * to.y,
  };
};

// Field.tsx draws a 130x80 viewBox with "meet" scaling, so the pitch is letterboxed inside the 1000x700 play space.
const pitchUnitsToPlay = (pitchX: number, pitchY: number): Point => {
  const scale = Math.min(FIELD_WIDTH / PITCH_VIEWBOX.width, FIELD_HEIGHT / PITCH_VIEWBOX.height);
  const offsetX = (FIELD_WIDTH - PITCH_VIEWBOX.width * scale) / 2;
  const offsetY = (FIELD_HEIGHT - PITCH_VIEWBOX.height * scale) / 2;
  return {
    x: offsetX + (pitchX - PITCH_VIEWBOX.minX) * scale,
    y: offsetY + pitchY * scale,
  };
};

const SHOT_ZONE = {
  leftEdge: pitchUnitsToPlay(SIX_YARD_BOX.depth, 0).x,
  rightEdge: pitchUnitsToPlay(SIX_YARD_BOX.pitchLength - SIX_YARD_BOX.depth, 0).x,
  top: pitchUnitsToPlay(0, SIX_YARD_BOX.top).y,
  bottom: pitchUnitsToPlay(0, SIX_YARD_BOX.bottom).y,
};

export const isInShotZone = (point: Point): boolean => {
  const inGoalRows = point.y >= SHOT_ZONE.top && point.y <= SHOT_ZONE.bottom;
  const nearAGoal = point.x <= SHOT_ZONE.leftEdge || point.x >= SHOT_ZONE.rightEdge;
  return inGoalRows && nearAGoal;
};

export const cloneSnapshot = (snapshot: Snapshot): Snapshot => {
  const players: Record<number, Point> = {};
  Object.entries(snapshot.players).forEach(([id, point]) => {
    players[Number(id)] = { x: point.x, y: point.y };
  });
  return {
    players,
    ball: { x: snapshot.ball.x, y: snapshot.ball.y },
    ballHolderId: snapshot.ballHolderId,
  };
};

export const snapshotFromFormation = (players: PlayersInFormationDTO[]): Snapshot => {
  const positions: Record<number, Point> = {};
  players.forEach((player) => {
    positions[player.id] = { x: player.x, y: player.y };
  });
  return { players: positions, ball: { ...BALL_START }, ballHolderId: null };
};

const createStep = (end: Snapshot, durationMs = DEFAULT_STEP_MS): PlayStepDraft => ({
  durationMs,
  end,
  curves: {},
  ballActionOverride: null,
  note: '',
});

export const createEmptyDraft = (players: PlayersInFormationDTO[]): PlayDraft => {
  const start = snapshotFromFormation(players);
  return { start, steps: [createStep(cloneSnapshot(start))] };
};

export const snapshotAtStage = (draft: PlayDraft, stage: number): Snapshot => {
  return stage === SETUP_STAGE ? draft.start : draft.steps[stage]!.end;
};

export const getStepStart = (draft: PlayDraft, stepIndex: number): Snapshot => {
  return stepIndex === 0 ? draft.start : draft.steps[stepIndex - 1]!.end;
};

export const getTotalDuration = (draft: PlayDraft): number => {
  return draft.steps.reduce((sum, step) => sum + step.durationMs, 0);
};

export const getStepStartTime = (draft: PlayDraft, stepIndex: number): number => {
  return draft.steps.slice(0, stepIndex).reduce((sum, step) => sum + step.durationMs, 0);
};

const syncHeldBall = (snapshot: Snapshot) => {
  if (snapshot.ballHolderId === null) return;
  const holder = snapshot.players[snapshot.ballHolderId];
  if (!holder) {
    snapshot.ballHolderId = null;
    return;
  }
  snapshot.ball = heldBallPoint(holder);
};

const syncAllHeldBalls = (draft: PlayDraft) => {
  syncHeldBall(draft.start);
  draft.steps.forEach((step) => syncHeldBall(step.end));
};

export const moveEntity = (
  draft: PlayDraft,
  stepIndex: number,
  target: EntityTarget,
  point: Point
): PlayDraft => {
  return produce(draft, (next) => {
    const end = next.steps[stepIndex]!.end;
    if (target === 'ball') {
      end.ball = point;
      end.ballHolderId = null;
    } else {
      end.players[target] = point;
    }
    syncAllHeldBalls(next);
  });
};

// Later moves that never changed this entity's position inherit the new starting spot.
export const moveStart = (draft: PlayDraft, target: EntityTarget, point: Point): PlayDraft => {
  return produce(draft, (next) => {
    const currentStart = target === 'ball' ? next.start.ball : next.start.players[target];
    const oldPoint = currentStart ? { x: currentStart.x, y: currentStart.y } : point;

    if (target === 'ball') {
      next.start.ball = { ...point };
      next.start.ballHolderId = null;
    } else {
      next.start.players[target] = { ...point };
    }

    for (const step of next.steps) {
      const currentEnd = target === 'ball' ? step.end.ball : step.end.players[target];
      if (!currentEnd || !isSamePoint(currentEnd, oldPoint)) break;

      if (target === 'ball') {
        step.end.ball = { ...point };
        step.end.ballHolderId = null;
      } else {
        step.end.players[target] = { ...point };
      }
    }
    syncAllHeldBalls(next);
  });
};

export const moveGroup = (
  draft: PlayDraft,
  stage: number,
  playerIds: number[],
  delta: Point
): PlayDraft => {
  let next = draft;
  for (const playerId of playerIds) {
    const current = snapshotAtStage(next, stage).players[playerId];
    if (!current) continue;
    const moved = clampToField({ x: current.x + delta.x, y: current.y + delta.y });
    next = stage === SETUP_STAGE ? moveStart(next, playerId, moved) : moveEntity(next, stage, playerId, moved);
  }
  return next;
};

const findNearestPlayerId = (snapshot: Snapshot, point: Point, radius: number): number | null => {
  let nearestId: number | null = null;
  let nearestDistance = radius;
  for (const [id, playerPoint] of Object.entries(snapshot.players)) {
    const distance = Math.hypot(playerPoint.x - point.x, playerPoint.y - point.y);
    if (distance <= nearestDistance) {
      nearestId = Number(id);
      nearestDistance = distance;
    }
  }
  return nearestId;
};

export const attachBallToNearestPlayer = (draft: PlayDraft, stage: number, radius: number): PlayDraft => {
  const snapshot = snapshotAtStage(draft, stage);
  const nearestId = findNearestPlayerId(snapshot, snapshot.ball, radius);
  if (nearestId === null) return draft;

  return produce(draft, (next) => {
    const target = snapshotAtStage(next, stage);
    const looseBall = { ...target.ball };
    target.ballHolderId = nearestId;

    if (stage === SETUP_STAGE) {
      for (const step of next.steps) {
        if (step.end.ballHolderId !== null || !isSamePoint(step.end.ball, looseBall)) break;
        step.end.ballHolderId = nearestId;
      }
    }
    syncAllHeldBalls(next);
  });
};

export const addStep = (draft: PlayDraft): PlayDraft => {
  return produce(draft, (next) => {
    const lastEnd = next.steps[next.steps.length - 1]!.end;
    next.steps.push(createStep(cloneSnapshot(lastEnd)));
  });
};

export const removeStep = (draft: PlayDraft, stepIndex: number): PlayDraft => {
  if (draft.steps.length <= 1) return draft;
  return produce(draft, (next) => {
    next.steps.splice(stepIndex, 1);
  });
};

export const setStepDuration = (draft: PlayDraft, stepIndex: number, durationMs: number): PlayDraft => {
  return produce(draft, (next) => {
    next.steps[stepIndex]!.durationMs = Math.max(MIN_STEP_MS, Math.round(durationMs));
  });
};

export const setStepNote = (draft: PlayDraft, stepIndex: number, note: string): PlayDraft => {
  return produce(draft, (next) => {
    next.steps[stepIndex]!.note = note;
  });
};

export const setBallActionOverride = (
  draft: PlayDraft,
  stepIndex: number,
  action: BallAction | null
): PlayDraft => {
  return produce(draft, (next) => {
    next.steps[stepIndex]!.ballActionOverride = action;
  });
};

export const setRunCurve = (
  draft: PlayDraft,
  stepIndex: number,
  playerId: number,
  curve: Point | null
): PlayDraft => {
  return produce(draft, (next) => {
    const curves = next.steps[stepIndex]!.curves;
    if (curve) {
      curves[playerId] = clampToField(curve);
    } else {
      delete curves[playerId];
    }
  });
};

export const detectBallAction = (from: Snapshot, to: Snapshot): BallAction | null => {
  if (to.ballHolderId !== null) {
    return to.ballHolderId === from.ballHolderId ? 'dribble' : 'pass';
  }
  if (isSamePoint(from.ball, to.ball)) return null;
  return isInShotZone(to.ball) ? 'shot' : 'pass';
};

export const getBallAction = (draft: PlayDraft, stepIndex: number): BallAction | null => {
  const step = draft.steps[stepIndex]!;
  return step.ballActionOverride ?? detectBallAction(getStepStart(draft, stepIndex), step.end);
};

const locateTime = (draft: PlayDraft, timeMs: number): { stepIndex: number; progress: number } => {
  let elapsed = 0;
  for (let index = 0; index < draft.steps.length; index++) {
    const duration = draft.steps[index]!.durationMs;
    if (timeMs < elapsed + duration) {
      return { stepIndex: index, progress: Math.max(0, (timeMs - elapsed) / duration) };
    }
    elapsed += duration;
  }
  return { stepIndex: draft.steps.length - 1, progress: 1 };
};

// The ball follows holders, not the action label: a kept holder carries it, a new holder receives it on arrival.
const ballDuringStep = (from: Snapshot, to: Snapshot, players: Record<number, Point>, progress: number): Point => {
  const receiverId = to.ballHolderId;
  const receiver = receiverId !== null ? players[receiverId] : undefined;
  if (receiverId === null || !receiver) return lerp(from.ball, to.ball, progress);

  const ballAtReceiver = heldBallPoint(receiver);
  return receiverId === from.ballHolderId ? ballAtReceiver : lerp(from.ball, ballAtReceiver, progress);
};

export const frameAtTime = (draft: PlayDraft, timeMs: number): PlayFrame => {
  const { stepIndex, progress } = locateTime(draft, timeMs);
  const step = draft.steps[stepIndex]!;
  const from = getStepStart(draft, stepIndex);

  const players: Record<number, Point> = {};
  Object.entries(step.end.players).forEach(([id, end]) => {
    const playerId = Number(id);
    players[playerId] = pointOnRun(from.players[playerId] ?? end, end, step.curves[playerId], progress);
  });

  const keepsHolder = from.ballHolderId === step.end.ballHolderId;
  return {
    snapshot: {
      players,
      ball: ballDuringStep(from, step.end, players, progress),
      ballHolderId: progress >= 1 || keepsHolder ? step.end.ballHolderId : null,
    },
    stepIndex,
    progress,
    ballAction: getBallAction(draft, stepIndex),
  };
};

export const draftToTimeline = (
  draft: PlayDraft,
  players: PlayersInFormationDTO[]
): WalkthroughTimelineDTO => {
  const timelinePlayers: WalkthroughTimelineDTO['players'] = {};
  players.forEach((player) => {
    const keyframes: KeyframeDTO[] = [];
    draft.steps.forEach((step, index) => {
      const from = getStepStart(draft, index).players[player.id] ?? { x: player.x, y: player.y };
      const to = step.end.players[player.id] ?? from;
      const curve = step.curves[player.id];
      keyframes.push({ time: 0, x: from.x, y: from.y, step: index + 1 });
      keyframes.push({
        time: step.durationMs,
        x: to.x,
        y: to.y,
        step: index + 1,
        ...(curve ? { curveX: curve.x, curveY: curve.y } : {}),
      });
    });
    timelinePlayers[player.id] = { keyframes, pathType: 'straight', color: player.color };
  });

  const ballKeyframes: BallKeyframeDTO[] = [];
  draft.steps.forEach((step, index) => {
    const from = getStepStart(draft, index);
    ballKeyframes.push({
      time: 0,
      x: from.ball.x,
      y: from.ball.y,
      step: index + 1,
      holderId: from.ballHolderId ?? undefined,
    });
    ballKeyframes.push({
      time: step.durationMs,
      x: step.end.ball.x,
      y: step.end.ball.y,
      step: index + 1,
      holderId: step.end.ballHolderId ?? undefined,
      action: step.ballActionOverride ?? undefined,
    });
  });

  const events: WalkthroughEventDTO[] = draft.steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => step.note.trim() !== '')
    .map(({ step, index }) => ({
      time: getStepStartTime(draft, index),
      type: NOTE_EVENT_TYPE,
      description: step.note.trim(),
    }));

  return {
    schemaVersion: PLAY_SCHEMA_VERSION,
    duration: getTotalDuration(draft),
    steps: draft.steps.map((step, index) => ({ stepNumber: index + 1, duration: step.durationMs })),
    players: timelinePlayers,
    ball: { keyframes: ballKeyframes, pathColor: '#FFFFFF' },
    events,
  };
};

type StepKeyframe = { time: number; step?: number };

const lastKeyframeOfStep = <T extends StepKeyframe>(keyframes: T[], stepNumber: number): T | null => {
  const inStep = keyframes.filter((kf) => (kf.step ?? 1) === stepNumber);
  if (inStep.length === 0) return null;
  return inStep.reduce((latest, kf) => (kf.time >= latest.time ? kf : latest));
};

const firstKeyframeOfStep = <T extends StepKeyframe>(keyframes: T[], stepNumber: number): T | null => {
  const inStep = keyframes.filter((kf) => (kf.step ?? 1) === stepNumber);
  if (inStep.length === 0) return null;
  return inStep.reduce((earliest, kf) => (kf.time < earliest.time ? kf : earliest));
};

const isBallAction = (value: string | undefined): value is BallAction =>
  BALL_ACTIONS.includes(value as BallAction);

export const isSnapshotPlay = (timeline: WalkthroughTimelineDTO): boolean => {
  return timeline.schemaVersion === PLAY_SCHEMA_VERSION && (timeline.steps?.length ?? 0) > 0;
};

export const timelineToDraft = (
  timeline: WalkthroughTimelineDTO,
  players: PlayersInFormationDTO[]
): PlayDraft | null => {
  if (!isSnapshotPlay(timeline)) return null;

  const sortedSteps = [...timeline.steps!].sort((a, b) => a.stepNumber - b.stepNumber);
  const firstStepNumber = sortedSteps[0]!.stepNumber;

  const start = snapshotFromFormation(players);
  players.forEach((player) => {
    const saved = timeline.players[player.id];
    const savedStart = saved ? firstKeyframeOfStep(saved.keyframes, firstStepNumber) : null;
    if (savedStart) start.players[player.id] = { x: savedStart.x, y: savedStart.y };
  });
  const savedBallStart = firstKeyframeOfStep(timeline.ball.keyframes, firstStepNumber);
  if (savedBallStart) {
    start.ball = { x: savedBallStart.x, y: savedBallStart.y };
    start.ballHolderId = savedBallStart.holderId ?? null;
  }

  const notes = (timeline.events ?? []).filter((event) => event.type === NOTE_EVENT_TYPE);

  const steps: PlayStepDraft[] = [];
  let previous = start;
  let stepStartTime = 0;

  sortedSteps.forEach((stepConfig) => {
    const end = cloneSnapshot(previous);
    const curves: Record<number, Point> = {};

    players.forEach((player) => {
      const saved = timeline.players[player.id];
      const keyframe = saved ? lastKeyframeOfStep(saved.keyframes, stepConfig.stepNumber) : null;
      if (!keyframe) return;
      end.players[player.id] = { x: keyframe.x, y: keyframe.y };
      if (keyframe.curveX != null && keyframe.curveY != null) {
        curves[player.id] = { x: keyframe.curveX, y: keyframe.curveY };
      }
    });

    const ballKeyframe = lastKeyframeOfStep(timeline.ball.keyframes, stepConfig.stepNumber);
    const savedAction = ballKeyframe?.action;
    if (ballKeyframe) {
      end.ball = { x: ballKeyframe.x, y: ballKeyframe.y };
      end.ballHolderId = ballKeyframe.holderId ?? null;
    }

    const stepEndTime = stepStartTime + stepConfig.duration;
    const note = notes.find((event) => event.time >= stepStartTime && event.time < stepEndTime);

    steps.push({
      durationMs: stepConfig.duration,
      end,
      curves,
      ballActionOverride: isBallAction(savedAction) ? savedAction : null,
      note: note?.description ?? '',
    });
    previous = end;
    stepStartTime = stepEndTime;
  });

  return { start, steps };
};
