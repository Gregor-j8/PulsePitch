import { useEffect, useState } from 'react';
import { Copy, Pencil, Play, Trash2, Workflow } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { PlayEditor } from './PlayEditor';
import { PlayViewer } from './PlayViewer';
import { isSnapshotPlay } from './playModel';
import { usePlayersByFormationId } from '../../../hooks/usePlayersInFormation';
import {
  useCreateWalkthrough,
  useDeleteWalkthrough,
  useGetWalkthroughsByFormationId,
} from '../../../hooks/useWalkthroughPlanner';
import { WalkthroughPlannerDTO } from '../../../types';

interface PlaysTabProps {
  formationId: number;
  onEditingChange: (isEditing: boolean) => void;
}

type PlaysView =
  | { kind: 'list' }
  | { kind: 'edit'; play: WalkthroughPlannerDTO | null }
  | { kind: 'view'; play: WalkthroughPlannerDTO };

export const PlaysTab = ({ formationId, onEditingChange }: PlaysTabProps) => {
  const [view, setView] = useState<PlaysView>({ kind: 'list' });
  const [playToDelete, setPlayToDelete] = useState<WalkthroughPlannerDTO | null>(null);

  const { data: players } = usePlayersByFormationId(formationId);
  const { data: allPlays, isLoading, error } = useGetWalkthroughsByFormationId(formationId);
  const createPlay = useCreateWalkthrough();
  const deletePlay = useDeleteWalkthrough();

  const plays = (allPlays ?? []).filter((play) => isSnapshotPlay(play.timeline));

  useEffect(() => {
    onEditingChange(view.kind === 'edit');
  }, [view.kind, onEditingChange]);

  const handleDuplicate = (play: WalkthroughPlannerDTO) => {
    createPlay.mutate({
      formationId,
      name: `${play.name} (copy)`,
      description: play.description,
      duration: play.duration,
      timeline: play.timeline,
    });
  };

  const handleConfirmDelete = () => {
    if (!playToDelete) return;
    deletePlay.mutate(playToDelete.id, { onSettled: () => setPlayToDelete(null) });
  };

  if (!players) {
    return <p className="text-neutral-500 py-8 text-center">Loading formation…</p>;
  }

  if (view.kind === 'edit') {
    return (
      <PlayEditor
        formationId={formationId}
        players={players}
        play={view.play}
        onClose={() => setView({ kind: 'list' })}
      />
    );
  }

  if (view.kind === 'view') {
    return <PlayViewer play={view.play} players={players} onClose={() => setView({ kind: 'list' })} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-neutral-900">Plays</h2>
        <Button variant="primary" onClick={() => setView({ kind: 'edit', play: null })}>
          New play
        </Button>
      </div>

      {error && <p className="text-danger-600 text-sm">Could not load plays: {error.message}</p>}
      {isLoading && <p className="text-neutral-500">Loading plays…</p>}

      {!isLoading && !error && plays.length === 0 && (
        <EmptyState
          icon={Workflow}
          title="No plays yet"
          description="A play is a short animation of your players and the ball moving across the field, one step at a time."
          actionLabel="Create your first play"
          onAction={() => setView({ kind: 'edit', play: null })}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {plays.map((play) => (
          <div key={play.id} className="bg-white border border-neutral-200 rounded-lg p-4 space-y-3">
            <div>
              <h3 className="font-semibold text-neutral-900 truncate">{play.name}</h3>
              <p className="text-sm text-neutral-500">
                {play.timeline.steps?.length ?? 0} steps · {(play.duration / 1000).toFixed(1)}s ·{' '}
                {new Date(play.updatedAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="primary" onClick={() => setView({ kind: 'view', play })}>
                <Play className="w-4 h-4 mr-1" />
                Play
              </Button>
              <Button size="sm" variant="outline" onClick={() => setView({ kind: 'edit', play })}>
                <Pencil className="w-4 h-4 mr-1" />
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => handleDuplicate(play)} aria-label="Duplicate play">
                <Copy className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPlayToDelete(play)} aria-label="Delete play">
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        isOpen={playToDelete !== null}
        onClose={() => setPlayToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete play?"
        message={`"${playToDelete?.name ?? ''}" will be permanently deleted.`}
        confirmText="Delete"
        isLoading={deletePlay.isPending}
      />
    </div>
  );
};
