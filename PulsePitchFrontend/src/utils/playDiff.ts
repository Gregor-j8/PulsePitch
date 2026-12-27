import { PlayersInFormationDTO } from '../types';
import { ZonePlay, ZoneStep, ZoneTarget } from '../managers/PlayGeneratorManager';

export interface PlayChanges {
  ballPathChanged: boolean;
  lines: string[];
  changedSteps: number[];
}

const PASS_VERBS: Record<string, string> = {
  pass: 'passes to',
  cross: 'crosses to',
  cut_back: 'cuts it back to',
  through_ball: 'plays a through ball to',
};

const zoneText = (zone: string) => zone.toLowerCase().replace(/_/g, ' ');

const targetText = (target: ZoneTarget | null, nameOf: (id: number | null) => string) => {
  if (!target) return '';
  switch (target.kind) {
    case 'zone':
      return target.zone ? `to ${zoneText(target.zone)}` : '';
    case 'beyond':
      return `beyond ${nameOf(target.relative_to_id)}`;
    case 'behind_line':
      return 'in behind the defence';
    case 'between':
      return `between ${nameOf(target.relative_to_id)} and ${nameOf(target.second_player_id)}`;
    default:
      return `${target.kind.replace(/_/g, ' ')} ${nameOf(target.relative_to_id)}`;
  }
};

const holdersBeforeEachStep = (plan: ZonePlay) => {
  const holders: (number | null)[] = [];
  let holder: number | null = plan.ball_start_player_id;
  for (const step of plan.steps) {
    holders.push(holder);
    if (step.ball.pass_to != null && PASS_VERBS[step.ball.action]) holder = step.ball.pass_to;
    if (step.ball.action === 'shot') holder = null;
  }
  return holders;
};

const ballText = (step: ZoneStep, holder: number | null, nameOf: (id: number | null) => string) => {
  const who = nameOf(holder);
  const { action, pass_to, to } = step.ball;
  if (PASS_VERBS[action]) {
    const receiverRun = step.runs.find((run) => run.player_id === pass_to);
    const where = receiverRun ? ` (${targetText(receiverRun.to, nameOf)})` : '';
    return `${who} ${PASS_VERBS[action]} ${nameOf(pass_to)}${where}`;
  }
  if (action === 'dribble') return `${who} dribbles ${targetText(to, nameOf)}`;
  if (action === 'shot') return `${who} shoots`;
  return `${who} holds the ball`;
};

const runsByPlayer = (step: ZoneStep | undefined, nameOf: (id: number | null) => string) =>
  new Map((step?.runs ?? []).map((run) => [run.player_id, targetText(run.to, nameOf)]));

export const describePlayChanges = (
  before: ZonePlay,
  after: ZonePlay,
  players: PlayersInFormationDTO[]
): PlayChanges => {
  const names = new Map(players.map((player) => [player.id, player.name]));
  const nameOf = (id: number | null) => (id == null ? 'nobody' : names.get(id) ?? `player ${id}`);
  const beforeHolders = holdersBeforeEachStep(before);
  const afterHolders = holdersBeforeEachStep(after);
  const lines: string[] = [];
  const changedSteps = new Set<number>();
  let ballPathChanged = before.ball_start_player_id !== after.ball_start_player_id;

  if (before.steps.length !== after.steps.length) {
    ballPathChanged = true;
    lines.push(`The play now has ${after.steps.length} steps (was ${before.steps.length}).`);
  }

  after.steps.forEach((step, index) => {
    const newBall = ballText(step, afterHolders[index] ?? null, nameOf);
    const oldStep = before.steps[index];
    const oldBall = oldStep ? ballText(oldStep, beforeHolders[index] ?? null, nameOf) : null;
    if (newBall !== oldBall) {
      ballPathChanged = true;
      changedSteps.add(index);
      lines.push(oldBall ? `Step ${index + 1}: ${newBall} (was: ${oldBall})` : `Step ${index + 1} (new): ${newBall}`);
    }

    const oldRuns = runsByPlayer(oldStep, nameOf);
    const newRuns = runsByPlayer(step, nameOf);
    const changedRuns = [...newRuns]
      .filter(([playerId, target]) => oldRuns.get(playerId) !== target && playerId !== step.ball.pass_to)
      .map(([playerId, target]) => `${nameOf(playerId)} runs ${target}`);
    const droppedRuns = [...oldRuns.keys()]
      .filter((playerId) => !newRuns.has(playerId) && playerId !== oldStep?.ball.pass_to)
      .map((playerId) => `${nameOf(playerId)} no longer runs`);
    changedRuns.push(...droppedRuns);
    if (changedRuns.length > 0) changedSteps.add(index);
    if (changedRuns.length > 0) lines.push(`Step ${index + 1} runs: ${changedRuns.join('; ')}`);
  });

  return { ballPathChanged, lines, changedSteps: [...changedSteps] };
};
