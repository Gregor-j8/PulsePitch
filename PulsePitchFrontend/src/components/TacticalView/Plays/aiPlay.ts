import { PlayersInFormationDTO } from '../../../types';
import { PlayScript } from '../../../managers/PlayGeneratorManager';
import {
  FIELD_HEIGHT,
  FIELD_WIDTH,
  PlayDraft,
  PlayStepDraft,
  Snapshot,
  TeamKey,
  cloneSnapshot,
  heldBallPoint,
  snapshotFromFormation,
  teamOfPlayer,
} from './playModel';

const clampToField = (x: number, y: number) => ({
  x: Math.min(FIELD_WIDTH, Math.max(0, x)),
  y: Math.min(FIELD_HEIGHT, Math.max(0, y)),
});

const goalAttackedBy = (team: TeamKey, players: PlayersInFormationDTO[]) => {
  const members = players.filter((player) => teamOfPlayer(player) === team);
  const meanX = members.reduce((sum, player) => sum + player.x, 0) / Math.max(1, members.length);
  const attacksLeftGoal = meanX > FIELD_WIDTH / 2;
  return { x: attacksLeftGoal ? 0 : FIELD_WIDTH, y: FIELD_HEIGHT / 2 };
};

const giveBallTo = (snapshot: Snapshot, playerId: number) => {
  snapshot.ballHolderId = playerId;
  snapshot.ball = heldBallPoint(snapshot.players[playerId]!);
};

// The server has already rejected scripts that break the rules, so this only replays them onto snapshots.
export const scriptToDraft = (script: PlayScript, players: PlayersInFormationDTO[]): PlayDraft => {
  const playersById = new Map(players.map((player) => [player.id, player]));
  const start = snapshotFromFormation(players);
  giveBallTo(start, script.ball_start_player_id);

  const steps: PlayStepDraft[] = [];
  let previous = start;

  for (const scriptStep of script.steps) {
    const end = cloneSnapshot(previous);
    let shotBy: number | null = null;
    let passTo: number | null = null;

    for (const action of scriptStep.actions) {
      if ((action.type === 'move' || action.type === 'dribble') && action.x != null && action.y != null) {
        end.players[action.player_id] = clampToField(action.x, action.y);
      }
      if (action.type === 'pass' && action.target_player_id != null) passTo = action.target_player_id;
      if (action.type === 'shot') shotBy = action.player_id;
    }

    if (passTo !== null) {
      giveBallTo(end, passTo);
    } else if (shotBy !== null) {
      end.ballHolderId = null;
      end.ball = goalAttackedBy(teamOfPlayer(playersById.get(shotBy)!), players);
    } else if (end.ballHolderId !== null) {
      giveBallTo(end, end.ballHolderId);
    }

    steps.push({
      durationMs: scriptStep.duration_ms,
      end,
      curves: {},
      ballActionOverride: shotBy !== null ? 'shot' : null,
      note: scriptStep.description,
    });
    previous = end;
  }

  return { start, steps };
};
