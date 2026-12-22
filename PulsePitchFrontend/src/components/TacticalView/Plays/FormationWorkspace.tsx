import { ReactNode, useState } from 'react';
import { LayoutGrid, Workflow, X } from 'lucide-react';
import { PlaysTab } from './PlaysTab';
import { isSnapshotPlay } from './playModel';
import { useGetWalkthroughsByFormationId } from '../../../hooks/useWalkthroughPlanner';

interface FormationWorkspaceProps {
  formationId: number;
  canManagePlays: boolean;
  board: ReactNode;
}

type WorkspaceMode = 'board' | 'plays';

const INTRO_DISMISSED_KEY = 'pulsepitch.plays-intro-dismissed';

const ManagerWorkspace = ({ formationId, board }: { formationId: number; board: ReactNode }) => {
  const [mode, setMode] = useState<WorkspaceMode>('board');
  const [isEditingPlay, setIsEditingPlay] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(
    () => localStorage.getItem(INTRO_DISMISSED_KEY) === 'true'
  );

  const { data: allPlays } = useGetWalkthroughsByFormationId(formationId);
  const playCount = (allPlays ?? []).filter((play) => isSnapshotPlay(play.timeline)).length;

  const dismissIntro = () => {
    localStorage.setItem(INTRO_DISMISSED_KEY, 'true');
    setIntroDismissed(true);
  };

  const tabClass = (tab: WorkspaceMode) =>
    `flex items-center gap-2 px-4 py-2 -mb-px border-b-2 font-medium transition-colors ${
      mode === tab
        ? 'border-primary-600 text-primary-700'
        : 'border-transparent text-neutral-500 hover:text-neutral-800'
    }`;

  return (
    <div className="space-y-4">
      {!isEditingPlay && (
        <div className="flex border-b border-neutral-200">
          <button type="button" className={tabClass('board')} onClick={() => setMode('board')}>
            <LayoutGrid className="w-4 h-4" />
            Formation board
          </button>
          <button type="button" className={tabClass('plays')} onClick={() => setMode('plays')}>
            <Workflow className="w-4 h-4" />
            Plays{playCount > 0 ? ` (${playCount})` : ''}
          </button>
        </div>
      )}

      {mode === 'board' && !introDismissed && (
        <div className="flex items-center gap-3 bg-primary-50 border border-primary-200 text-primary-800 rounded-lg px-4 py-2 text-sm">
          <span className="flex-1">
            New: design animated plays for this formation.{' '}
            <button type="button" className="underline font-medium" onClick={() => setMode('plays')}>
              Open Plays
            </button>
          </span>
          <button type="button" onClick={dismissIntro} aria-label="Dismiss" className="text-primary-700 hover:text-primary-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mode === 'board' && board}
      {mode === 'plays' && <PlaysTab formationId={formationId} onEditingChange={setIsEditingPlay} />}
    </div>
  );
};

export const FormationWorkspace = ({ formationId, canManagePlays, board }: FormationWorkspaceProps) => {
  if (!canManagePlays) {
    return <>{board}</>;
  }

  return <ManagerWorkspace formationId={formationId} board={board} />;
};
