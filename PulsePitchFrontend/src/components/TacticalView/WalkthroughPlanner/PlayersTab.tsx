import { Eraser, Pencil } from 'lucide-react';
import { PlayersInFormationDTO } from '../../../types';
import { Button } from '../../ui';

interface PlayersTabProps {
  players: PlayersInFormationDTO[];
  selectedPlayerId: number | null;
  selectedEntityType: 'player' | 'ball';
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onSelectPlayer: (playerId: number | null) => void;
  onSelectBall: () => void;
  onClearPath: (playerId: number) => void;
  onClearBallPath: () => void;
}

const TEAM_ONE_LAST_POSITION_ID = 11;

export const PlayersTab = ({
  players,
  selectedPlayerId,
  selectedEntityType,
  isEditMode,
  onToggleEditMode,
  onSelectPlayer,
  onSelectBall,
  onClearPath,
  onClearBallPath,
}: PlayersTabProps) => {
  const teams = [
    { label: 'Team 1', members: players.filter((p) => p.positionId <= TEAM_ONE_LAST_POSITION_ID) },
    { label: 'Team 2', members: players.filter((p) => p.positionId > TEAM_ONE_LAST_POSITION_ID) },
  ].filter((team) => team.members.length > 0);

  const selectedPlayer = selectedEntityType === 'player' ? players.find((p) => p.id === selectedPlayerId) : undefined;
  const isBallSelected = selectedEntityType === 'ball';

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs text-neutral-500">
          {isEditMode ? 'Pick a player or the ball, then click the pitch to plot their run.' : 'Turn on editing to draw runs by hand.'}
        </p>
        <Button variant={isEditMode ? 'primary' : 'outline'} size="sm" onClick={onToggleEditMode}>
          <Pencil className="mr-1.5 h-3.5 w-3.5" />
          {isEditMode ? 'Editing' : 'Edit paths'}
        </Button>
      </div>

      {(selectedPlayer || isBallSelected) && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary-200 bg-primary-50 px-3 py-2">
          <span className="truncate text-sm font-medium text-primary-800">
            {isBallSelected ? 'Ball' : selectedPlayer?.name || `Player ${selectedPlayer?.positionId}`}
          </span>
          <button
            type="button"
            onClick={() => (isBallSelected ? onClearBallPath() : selectedPlayer && onClearPath(selectedPlayer.id))}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger-600 hover:bg-danger-50"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear path
          </button>
        </div>
      )}

      {teams.map((team) => (
        <div key={team.label}>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500">{team.label}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {team.members.map((player) => {
              const isSelected = selectedEntityType === 'player' && player.id === selectedPlayerId;
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => onSelectPlayer(isSelected ? null : player.id)}
                  className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition-colors ${
                    isSelected
                      ? 'border-primary-400 bg-primary-100 text-primary-800'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: player.color || '#3B82F6' }}
                  >
                    {player.positionId}
                  </span>
                  <span className="truncate">{player.name || `Player ${player.positionId}`}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={onSelectBall}
        className={`flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition-colors ${
          isBallSelected
            ? 'border-primary-400 bg-primary-100 text-primary-800'
            : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
        }`}
      >
        <span className="h-5 w-5 shrink-0 rounded-full border-2 border-neutral-400 bg-white" />
        Ball
      </button>
    </div>
  );
};
