import { useMemo } from 'react';
import { Button } from '../../ui/Button';
import { PlayControls } from './PlayControls';
import { PlayStage } from './PlayStage';
import { usePlayback } from './usePlayback';
import { createEmptyDraft, frameAtTime, getTotalDuration, timelineToDraft } from './playModel';
import { PlayersInFormationDTO, WalkthroughPlannerDTO } from '../../../types';

interface PlayViewerProps {
  play: WalkthroughPlannerDTO;
  players: PlayersInFormationDTO[];
  onClose: () => void;
}

export const PlayViewer = ({ play, players, onClose }: PlayViewerProps) => {
  const draft = useMemo(
    () => timelineToDraft(play.timeline, players) ?? createEmptyDraft(players),
    [play.timeline, players]
  );
  const durationMs = getTotalDuration(draft);
  const playback = usePlayback(durationMs);
  const positions = frameAtTime(draft, playback.currentTime).snapshot;

  return (
    <div className="space-y-4 mx-auto w-full max-w-[1200px] px-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onClose}>
          ← Back to plays
        </Button>
        <h3 className="text-lg font-semibold text-neutral-900">{play.name}</h3>
      </div>

      <PlayStage players={players} positions={positions} isPlaying={playback.isPlaying} />

      <PlayControls
        isPlaying={playback.isPlaying}
        currentTime={playback.currentTime}
        durationMs={durationMs}
        speed={playback.speed}
        onPlay={playback.play}
        onPause={playback.pause}
        onRestart={playback.restart}
        onSeek={playback.seek}
        onSpeedChange={playback.setSpeed}
      />
    </div>
  );
};
