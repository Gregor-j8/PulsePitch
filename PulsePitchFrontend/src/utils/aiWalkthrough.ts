import { PlayersInFormationDTO, WalkthroughTimeline } from '../types';
import { PlayScript } from '../managers/PlayGeneratorManager';
import { generateEmptyTimeline } from './walkthroughHelpers';

const FIELD_WIDTH = 1000;
const FIELD_HEIGHT = 700;
const TEAM_ONE_LAST_POSITION_ID = 11;
const BALL_AT_FEET_OFFSET = { x: 16, y: 14 };
const DRAWN_VIEW_WIDTH_YARDS = 130;
const PITCH_LENGTH_YARDS = 120;
const PITCH_WIDTH_YARDS = 80;
const YARD = FIELD_WIDTH / DRAWN_VIEW_WIDTH_YARDS;
const GOAL_LINE_LEFT = (FIELD_WIDTH - PITCH_LENGTH_YARDS * YARD) / 2;
const GOAL_LINE_RIGHT = FIELD_WIDTH - GOAL_LINE_LEFT;
const TOUCHLINE_TOP = (FIELD_HEIGHT - PITCH_WIDTH_YARDS * YARD) / 2;
const TOUCHLINE_BOTTOM = FIELD_HEIGHT - TOUCHLINE_TOP;
const SHOT_DEPTH_INTO_NET = YARD;

interface Point {
  x: number;
  y: number;
}

const clampToField = ({ x, y }: Point): Point => ({
  x: Math.min(GOAL_LINE_RIGHT, Math.max(GOAL_LINE_LEFT, x)),
  y: Math.min(TOUCHLINE_BOTTOM, Math.max(TOUCHLINE_TOP, y)),
});

const atFeet = (player: Point): Point =>
  clampToField({ x: player.x + BALL_AT_FEET_OFFSET.x, y: player.y + BALL_AT_FEET_OFFSET.y });

const isTeamOne = (player: PlayersInFormationDTO) => player.positionId <= TEAM_ONE_LAST_POSITION_ID;

const goalAttackedBy = (shooter: PlayersInFormationDTO, players: PlayersInFormationDTO[]): Point => {
  const team = players.filter((player) => isTeamOne(player) === isTeamOne(shooter));
  const meanX = team.reduce((sum, player) => sum + player.x, 0) / Math.max(1, team.length);
  const attacksLeftGoal = meanX > FIELD_WIDTH / 2;
  return {
    x: attacksLeftGoal ? GOAL_LINE_LEFT - SHOT_DEPTH_INTO_NET : GOAL_LINE_RIGHT + SHOT_DEPTH_INTO_NET,
    y: FIELD_HEIGHT / 2,
  };
};

// The server has already rejected scripts that break the rules, so this only replays them as keyframes.
export const scriptToTimeline = (script: PlayScript, players: PlayersInFormationDTO[]): WalkthroughTimeline => {
  const timeline = generateEmptyTimeline(players.map((player) => player.id));
  const playersById = new Map(players.map((player) => [player.id, player]));
  const positions = new Map<number, Point>(players.map((player) => [player.id, { x: player.x, y: player.y }]));

  let holderId: number | null = script.ball_start_player_id;
  let ball = atFeet(positions.get(holderId)!);
  let stepStartTime = 0;
  timeline.steps = [];

  script.steps.forEach((scriptStep, index) => {
    const stepNumber = index + 1;
    const duration = Math.round(scriptStep.duration_ms);
    timeline.steps.push({ stepNumber, duration });

    let passTo: number | null = null;
    let shooterId: number | null = null;
    for (const action of scriptStep.actions) {
      if ((action.type === 'move' || action.type === 'dribble') && action.x != null && action.y != null) {
        const from = positions.get(action.player_id)!;
        const to = clampToField({ x: action.x, y: action.y });
        timeline.players[action.player_id]!.keyframes.push(
          { step: stepNumber, time: 0, x: from.x, y: from.y },
          { step: stepNumber, time: duration, x: to.x, y: to.y },
        );
        positions.set(action.player_id, to);
      }
      if (action.type === 'pass' && action.target_player_id != null) passTo = action.target_player_id;
      if (action.type === 'shot') shooterId = action.player_id;
    }

    const ballStart = ball;
    if (passTo !== null) {
      holderId = passTo;
      ball = atFeet(positions.get(passTo)!);
    } else if (shooterId !== null) {
      holderId = null;
      ball = goalAttackedBy(playersById.get(shooterId)!, players);
    } else if (holderId !== null) {
      ball = atFeet(positions.get(holderId)!);
    }

    timeline.ball.keyframes.push(
      { step: stepNumber, time: 0, x: ballStart.x, y: ballStart.y },
      { step: stepNumber, time: duration, x: ball.x, y: ball.y, holderId: holderId ?? undefined },
    );
    timeline.events.push({ time: stepStartTime, type: 'note', description: scriptStep.description });
    stepStartTime += duration;
  });

  timeline.duration = stepStartTime;
  return timeline;
};
