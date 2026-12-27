import { ChevronLeft, ChevronRight, Pause, Play, Redo2, Repeat, SkipBack, SkipForward, Undo2 } from 'lucide-react';
import { PlaybackSpeed } from '../../../types';
import { formatTime } from '../../../utils/walkthroughHelpers';

interface WalkthroughControlsProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  speed: PlaybackSpeed;
  loop: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onPrevFrame: () => void;
  onNextFrame: () => void;
  onGoToEnd: () => void;
  onSeek: (time: number) => void;
  onSetSpeed: (speed: PlaybackSpeed) => void;
  onToggleLoop: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2];

const iconButton = 'rounded-md p-1.5 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-40 disabled:hover:bg-transparent';

export const WalkthroughControls = ({
  isPlaying,
  currentTime,
  duration,
  speed,
  loop,
  onTogglePlay,
  onRestart,
  onPrevFrame,
  onNextFrame,
  onGoToEnd,
  onSeek,
  onSetSpeed,
  onToggleLoop,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: WalkthroughControlsProps) => {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-surface px-3 py-2">
      <div className="flex items-center gap-0.5">
        <button type="button" className={iconButton} onClick={onRestart} title="Restart (R)" aria-label="Restart">
          <SkipBack className="h-4 w-4" />
        </button>
        <button type="button" className={iconButton} onClick={onPrevFrame} title="Back a little (←)" aria-label="Back a little">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="mx-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 text-white hover:bg-primary-700"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>
        <button type="button" className={iconButton} onClick={onNextFrame} title="Forward a little (→)" aria-label="Forward a little">
          <ChevronRight className="h-4 w-4" />
        </button>
        <button type="button" className={iconButton} onClick={onGoToEnd} title="Go to end" aria-label="Go to end">
          <SkipForward className="h-4 w-4" />
        </button>
      </div>

      <input
        type="range"
        min={0}
        max={Math.max(duration, 1)}
        step={10}
        value={Math.min(currentTime, duration)}
        onChange={(e) => onSeek(Number(e.target.value))}
        disabled={duration === 0}
        aria-label="Playback position"
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-primary-600"
      />

      <span className="shrink-0 font-mono text-xs text-neutral-600">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>

      <div className="flex shrink-0 items-center rounded-md border border-neutral-200 p-0.5">
        {SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onSetSpeed(option)}
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${
              speed === option ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            {option}x
          </button>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 border-l border-neutral-200 pl-2">
        <button
          type="button"
          className={`${iconButton} ${loop ? 'bg-primary-50 text-primary-700' : ''}`}
          onClick={onToggleLoop}
          title={loop ? 'Loop on' : 'Loop off'}
          aria-pressed={loop}
          aria-label="Loop"
        >
          <Repeat className="h-4 w-4" />
        </button>
        <button type="button" className={iconButton} onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
          <Undo2 className="h-4 w-4" />
        </button>
        <button type="button" className={iconButton} onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)" aria-label="Redo">
          <Redo2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
