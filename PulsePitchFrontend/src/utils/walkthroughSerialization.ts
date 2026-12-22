import { PlayerWalkthrough, StepConfig, WalkthroughPlannerDTO, WalkthroughTimeline, WalkthroughTimelineDTO } from "../types";
import { generateEmptyTimeline } from "./walkthroughHelpers";

interface TimedKeyframe {
  time: number;
  step?: number;
}

interface InferredSteps<T> {
  keyframeLists: T[][];
  steps: StepConfig[];
}

// The backend does not store steps yet. The editor saves keyframes ordered by step, then time,
// so a time that goes backwards inside one list marks the start of the next step.
const inferStepsFromOrder = <T extends TimedKeyframe>(keyframeLists: T[][], totalDuration: number): InferredSteps<T> => {
  let stepCount = 1;
  const longestTimeInStep = new Map<number, number>();

  const labelled = keyframeLists.map((keyframes) => {
    let step = 1;
    let previousTime = -Infinity;
    return keyframes.map((keyframe) => {
      if (keyframe.time < previousTime) step += 1;
      previousTime = keyframe.time;
      stepCount = Math.max(stepCount, step);
      longestTimeInStep.set(step, Math.max(longestTimeInStep.get(step) ?? 0, keyframe.time));
      return { ...keyframe, step };
    });
  });

  const measured = Array.from({ length: stepCount }, (_, index) => longestTimeInStep.get(index + 1) ?? 0);
  const measuredTotal = measured.reduce((sum, duration) => sum + duration, 0);
  const durations =
    measured.every((duration) => duration > 0) && measuredTotal === totalDuration
      ? measured
      : measured.map(() => totalDuration / stepCount);

  return {
    keyframeLists: labelled,
    steps: durations.map((duration, index) => ({ stepNumber: index + 1, duration })),
  };
};

export const timelineFromSaved = (saved: WalkthroughPlannerDTO, playerIds: number[]): WalkthroughTimeline => {
  const empty = generateEmptyTimeline(playerIds);
  const source = saved.timeline;
  const duration = source.duration || saved.duration || empty.duration;

  const savedPlayers = Object.entries(source.players ?? {}).map(([key, playerPath]) => ({
    playerId: Number(key),
    playerPath,
  }));
  const ballKeyframes = source.ball?.keyframes ?? [];
  const allLists = [...savedPlayers.map(({ playerPath }) => playerPath.keyframes ?? []), ballKeyframes];

  const hasSavedSteps = !!source.steps?.length || allLists.some((list) => list.some((keyframe) => keyframe.step != null));
  const inferred = hasSavedSteps
    ? { keyframeLists: allLists, steps: source.steps?.length ? source.steps : [{ stepNumber: 1, duration }] }
    : inferStepsFromOrder(allLists, duration);

  const players: Record<number, PlayerWalkthrough> = { ...empty.players };
  savedPlayers.forEach(({ playerId, playerPath }, index) => {
    players[playerId] = { ...playerPath, playerId, keyframes: inferred.keyframeLists[index] ?? [] };
  });

  return {
    duration,
    steps: inferred.steps,
    players,
    ball: { ...empty.ball, ...source.ball, keyframes: inferred.keyframeLists[savedPlayers.length] ?? [] },
    events: source.events ?? [],
  };
};

const roundKeyframeTimes = <T extends { time: number }>(keyframes: T[]): T[] =>
  keyframes.map((keyframe) => ({ ...keyframe, time: Math.round(keyframe.time) }));

export const timelineToSave = (timeline: WalkthroughTimeline): WalkthroughTimelineDTO => ({
  duration: Math.round(timeline.duration),
  steps: timeline.steps,
  players: Object.fromEntries(
    Object.entries(timeline.players).map(([playerId, playerPath]) => [
      playerId,
      { ...playerPath, keyframes: roundKeyframeTimes(playerPath.keyframes) },
    ])
  ),
  ball: { ...timeline.ball, keyframes: roundKeyframeTimes(timeline.ball.keyframes) },
  events: timeline.events.map((event) => ({ ...event, time: Math.round(event.time) })),
});
