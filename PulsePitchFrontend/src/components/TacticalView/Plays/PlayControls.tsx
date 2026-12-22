import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from '../../ui/Button';
import { PlaybackSpeed } from '../../../types';

export interface MoveMarker {
  timeMs: number;
  label: string;
}

interface PlayControlsProps {
  isPlaying: boolean;
  currentTime: number;
  durationMs: number;
  speed: PlaybackSpeed;
  onPlay: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSeek: (timeMs: number) => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  markers?: MoveMarker[];
  activeMarkerIndex?: number;
  onMarkerClick?: (index: number) => void;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2];

const formatSeconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export const PlayControls = ({
  isPlaying,
  currentTime,
  durationMs,
  speed,
  onPlay,
  onPause,
  onRestart,
  onSeek,
  onSpeedChange,
  markers = [],
  activeMarkerIndex,
  onMarkerClick,
}: PlayControlsProps) => {
  return (
    <div className="flex flex-wrap items-center gap-3 bg-white border border-neutral-200 rounded-lg px-4 py-3">
      <Button variant="primary" size="sm" onClick={isPlaying ? onPause : onPlay}>
        {isPlaying ? <Pause className="w-4 h-4 mr-1" /> : <Play className="w-4 h-4 mr-1" />}
        {isPlaying ? 'Pause' : 'Play'}
      </Button>
      <Button variant="ghost" size="sm" onClick={onRestart} aria-label="Restart">
        <RotateCcw className="w-4 h-4" />
      </Button>

      <div className="relative flex-1 min-w-[160px] pt-5">
        {markers.map((marker, index) => (
          <button
            key={marker.label}
            type="button"
            onClick={() => onMarkerClick?.(index)}
            disabled={!onMarkerClick}
            title={marker.label}
            className={`absolute top-0 -translate-x-1/2 px-1.5 rounded text-[11px] font-semibold leading-4 transition-colors ${
              index === activeMarkerIndex
                ? 'bg-primary-600 text-white'
                : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
            }`}
            style={{ left: `${durationMs > 0 ? (marker.timeMs / durationMs) * 100 : 0}%` }}
          >
            {index + 1}
          </button>
        ))}
        <input
          type="range"
          min={0}
          max={durationMs}
          step={50}
          value={currentTime}
          onChange={(event) => onSeek(Number(event.target.value))}
          className="w-full"
          aria-label="Play position"
        />
      </div>
      <span className="text-sm text-neutral-600 tabular-nums w-24 text-right">
        {formatSeconds(currentTime)} / {formatSeconds(durationMs)}
      </span>

      <div className="flex gap-1">
        {SPEEDS.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={option === speed ? 'primary' : 'ghost'}
            onClick={() => onSpeedChange(option)}
          >
            {option}x
          </Button>
        ))}
      </div>
    </div>
  );
};
