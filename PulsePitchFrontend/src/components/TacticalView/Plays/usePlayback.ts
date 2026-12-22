import { useCallback, useEffect, useRef, useState } from 'react';
import { PlaybackSpeed } from '../../../types';

export const usePlayback = (durationMs: number) => {
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const timeRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying) return;

    let frameHandle = 0;
    const tick = (now: number) => {
      const previousFrame = lastFrameRef.current ?? now;
      lastFrameRef.current = now;

      const nextTime = timeRef.current + (now - previousFrame) * speed;
      if (nextTime >= durationMs) {
        timeRef.current = durationMs;
        setCurrentTime(durationMs);
        setIsPlaying(false);
        return;
      }

      timeRef.current = nextTime;
      setCurrentTime(nextTime);
      frameHandle = requestAnimationFrame(tick);
    };

    frameHandle = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameHandle);
      lastFrameRef.current = null;
    };
  }, [isPlaying, speed, durationMs]);

  const seek = useCallback((timeMs: number) => {
    timeRef.current = timeMs;
    setCurrentTime(timeMs);
  }, []);

  const play = useCallback(() => {
    if (timeRef.current >= durationMs) seek(0);
    setIsPlaying(true);
  }, [durationMs, seek]);

  const pause = useCallback(() => setIsPlaying(false), []);

  const restart = useCallback(() => {
    seek(0);
    setIsPlaying(true);
  }, [seek]);

  const reset = useCallback(() => {
    setIsPlaying(false);
    seek(0);
  }, [seek]);

  return { currentTime, isPlaying, speed, setSpeed, play, pause, restart, reset, seek };
};
