import { useCallback, useEffect, useRef, useState } from 'react';
import { useImmer } from 'use-immer';
import { Draft } from 'immer';
import { Field } from '../Field';
import { toast } from 'react-toastify';
import { Eye, EyeOff, ListOrdered, Save, Sparkles, Users } from 'lucide-react';
import { Button } from '../../ui/Button';
import { PathOverlay } from './PathOverlay';
import { PlayersTab } from './PlayersTab';
import { StepSelector } from './StepSelector';
import { WalkthroughControls } from './WalkthroughControls';
import { WalkthroughTimeline } from './WalkthroughTimeline';
import { AnimatedPlayer } from './AnimatedPlayer';
import { AnimatedBall } from './AnimatedBall';
import { AiPlayPanel } from './AiPlayPanel';
import { WalkthroughPicker } from './WalkthroughPicker';
import { ConfirmDialog, TabItem, Tabs } from '../../ui';
import { PlayersInFormationDTO, WalkthroughPlannerDTO, PlaybackSpeed, WalkthroughTimeline as WalkthroughTimelineType } from '../../../types';
import { getInterpolatedPositionForStep, getStepAndLocalTime, generateEmptyTimeline } from '../../../utils/walkthroughHelpers';
import { useGetWalkthroughsByFormationId, useCreateWalkthrough, useUpdateWalkthrough, useDeleteWalkthrough } from '../../../hooks/useWalkthroughPlanner';
import { timelineFromSaved, timelineToSave } from '../../../utils/walkthroughSerialization';
import { scriptToTimeline } from '../../../utils/aiWalkthrough';
import { GeneratePlayResponse } from '../../../managers/PlayGeneratorManager';

interface WalkthroughPlannerCanvasProps {
  formationId: number;
  players: PlayersInFormationDTO[];
}

const REFERENCE_WIDTH = 1000;
const REFERENCE_HEIGHT = 700;

type PendingAction = { kind: 'switch'; id: number } | { kind: 'new' } | { kind: 'delete' };
type SidePanelTab = 'ai' | 'players' | 'steps';

export const WalkthroughPlannerCanvas = ({
  formationId,
  players,
}: WalkthroughPlannerCanvasProps) => {
  const [selectedWalkthroughId, setSelectedWalkthroughId] = useState<number | null>(null);
  const [walkthroughName, setWalkthroughName] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const loadedSavedRef = useRef(false);
  const [timeline, setTimeline] = useImmer<WalkthroughTimelineType>(() => generateEmptyTimeline(players.map(p => p.id)));

  const [playbackState, setPlaybackState] = useImmer({
    currentTime: 0,
    isPlaying: false,
    speed: 1 as PlaybackSpeed,
    loop: false,
  });

  const [showPaths, setShowPaths] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [selectedEntityType, setSelectedEntityType] = useState<'player' | 'ball'>('player');
  const [activeStep, setActiveStep] = useState(1);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pitchAreaRef = useRef<HTMLDivElement | null>(null);
  const [sidePanelTab, setSidePanelTab] = useState<SidePanelTab>('ai');
  const [isAiBusy, setIsAiBusy] = useState(false);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number>(0);

  const [history, setHistory] = useState<WalkthroughTimelineType[]>(() => [generateEmptyTimeline(players.map(p => p.id))]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const pendingHistorySave = useRef(false);

  const {
    data: savedWalkthroughs,
    isLoading: isLoadingSaved,
    isError: failedToLoadSaved,
    refetch: retryLoadSaved,
  } = useGetWalkthroughsByFormationId(formationId);
  const isSavedStateUnknown = isLoadingSaved || failedToLoadSaved;
  const createWalkthrough = useCreateWalkthrough();
  const updateWalkthrough = useUpdateWalkthrough();
  const isSaving = createWalkthrough.isPending || updateWalkthrough.isPending;

  const deleteWalkthrough = useDeleteWalkthrough();

  const loadWalkthrough = useCallback((saved: WalkthroughPlannerDTO | null) => {
    const loaded = saved ? timelineFromSaved(saved, players.map(p => p.id)) : generateEmptyTimeline(players.map(p => p.id));
    setTimeline(() => loaded);
    setHistory([JSON.parse(JSON.stringify(loaded)) as WalkthroughTimelineType]);
    setHistoryIndex(0);
    pendingHistorySave.current = false;
    setSelectedWalkthroughId(saved?.id ?? null);
    setWalkthroughName(saved?.name ?? '');
    setLastSavedAt(saved ? new Date(saved.updatedAt) : null);
    setIsDirty(false);
    setActiveStep(1);
    setPlaybackState(draft => {
      draft.currentTime = 0;
      draft.isPlaying = false;
    });
  }, [players, setTimeline, setPlaybackState]);

  useEffect(() => {
    if (!savedWalkthroughs || loadedSavedRef.current) return;
    loadedSavedRef.current = true;
    const [latest] = savedWalkthroughs;
    if (latest) loadWalkthrough(latest);
  }, [savedWalkthroughs, loadWalkthrough]);

  const runAction = useCallback(async (action: PendingAction) => {
    if (action.kind === 'switch') {
      loadWalkthrough(savedWalkthroughs?.find(w => w.id === action.id) ?? null);
    } else if (action.kind === 'new') {
      loadWalkthrough(null);
    } else if (selectedWalkthroughId !== null) {
      try {
        await deleteWalkthrough.mutateAsync(selectedWalkthroughId);
        loadWalkthrough(savedWalkthroughs?.find(w => w.id !== selectedWalkthroughId) ?? null);
        toast.success('Walkthrough deleted.');
      } catch {
        toast.error("Couldn't delete the walkthrough. Please try again.");
      }
    }
  }, [loadWalkthrough, savedWalkthroughs, selectedWalkthroughId, deleteWalkthrough]);

  const requestAction = useCallback((action: PendingAction) => {
    if (action.kind === 'delete' || isDirty) {
      setPendingAction(action);
    } else {
      void runAction(action);
    }
  }, [isDirty, runAction]);

  const mutateTimeline = useCallback((updater: (draft: Draft<WalkthroughTimelineType>) => void) => {
    setTimeline(updater);
    pendingHistorySave.current = true;
    setIsDirty(true);
  }, [setTimeline]);

  useEffect(() => {
    if (!pendingHistorySave.current) return;
    pendingHistorySave.current = false;

    const snapshot = JSON.parse(JSON.stringify(timeline)) as WalkthroughTimelineType;
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(snapshot);
      if (newHistory.length > 50) newHistory.shift();
      return newHistory;
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [timeline, historyIndex]);

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const newIndex = historyIndex - 1;
    setHistoryIndex(newIndex);
    const snapshot = JSON.parse(JSON.stringify(history[newIndex])) as WalkthroughTimelineType;
    setTimeline(() => snapshot);
    setIsDirty(true);
  }, [historyIndex, history, setTimeline]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const newIndex = historyIndex + 1;
    setHistoryIndex(newIndex);
    const snapshot = JSON.parse(JSON.stringify(history[newIndex])) as WalkthroughTimelineType;
    setTimeline(() => snapshot);
    setIsDirty(true);
  }, [historyIndex, history, setTimeline]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleTogglePlay = useCallback(() => {
    setPlaybackState(draft => {
      draft.isPlaying = !draft.isPlaying;
      if (draft.currentTime >= timeline.duration) {
        draft.currentTime = 0;
      }
    });
  }, [setPlaybackState, timeline.duration]);

  const handleRestart = useCallback(() => {
    setPlaybackState(draft => {
      draft.currentTime = 0;
      draft.isPlaying = false;
    });
  }, [setPlaybackState]);

  const handlePrevFrame = useCallback(() => {
    setPlaybackState(draft => {
      draft.currentTime = Math.max(0, draft.currentTime - 100);
    });
  }, [setPlaybackState]);

  const handleNextFrame = useCallback(() => {
    setPlaybackState(draft => {
      draft.currentTime = Math.min(timeline.duration, draft.currentTime + 100);
    });
  }, [setPlaybackState, timeline.duration]);

  const handleGoToEnd = useCallback(() => {
    setPlaybackState(draft => {
      draft.currentTime = timeline.duration;
      draft.isPlaying = false;
    });
  }, [setPlaybackState, timeline.duration]);

  const handleSetSpeed = useCallback((speed: PlaybackSpeed) => {
    setPlaybackState(draft => {
      draft.speed = speed;
    });
  }, [setPlaybackState]);

  const handleToggleLoop = useCallback(() => {
    setPlaybackState(draft => {
      draft.loop = !draft.loop;
    });
  }, [setPlaybackState]);

  const handleSeek = useCallback((time: number) => {
    setPlaybackState(draft => {
      draft.currentTime = time;
    });
  }, [setPlaybackState]);

  const handleSaveWalkthrough = useCallback(async () => {
    const name = walkthroughName.trim() || `Walkthrough ${new Date().toLocaleDateString()}`;
    const walkthroughData: Partial<WalkthroughPlannerDTO> = {
      formationId,
      name,
      description: 'Tactical walkthrough',
      duration: Math.round(timeline.duration),
      timeline: timelineToSave(timeline),
    };

    try {
      if (selectedWalkthroughId) {
        await updateWalkthrough.mutateAsync({ id: selectedWalkthroughId, data: { ...walkthroughData, id: selectedWalkthroughId } });
      } else {
        const created = await createWalkthrough.mutateAsync(walkthroughData);
        setSelectedWalkthroughId(created.id);
      }
      setWalkthroughName(name);
      setLastSavedAt(new Date());
      setIsDirty(false);
      toast.success('Walkthrough saved.');
    } catch {
      toast.error("Couldn't save the walkthrough. Please try again.");
    }
  }, [formationId, timeline, selectedWalkthroughId, walkthroughName, createWalkthrough, updateWalkthrough]);

  const handleFieldClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditMode || isSavedStateUnknown || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const refX = (x / containerSize.width) * REFERENCE_WIDTH;
    const refY = (y / containerSize.height) * REFERENCE_HEIGHT;

    const { currentStep, localTime } = getStepAndLocalTime(playbackState.currentTime, timeline.steps);
    const keyframeTime = currentStep === activeStep ? localTime : 0;

    if (selectedEntityType === 'ball') {
      mutateTimeline(draft => {
        const stepKeyframes = draft.ball.keyframes.filter(kf => (kf.step ?? 1) === activeStep);
        if (stepKeyframes.length === 0 && keyframeTime > 0) {
          draft.ball.keyframes.push({ time: 0, x: 500, y: 350, step: activeStep });
        }
        draft.ball.keyframes.push({
          time: keyframeTime,
          x: refX,
          y: refY,
          step: activeStep,
        });
        draft.ball.keyframes.sort((a, b) => (a.step ?? 1) - (b.step ?? 1) || a.time - b.time);
      });
    } else {
      if (!selectedPlayerId) return;

      mutateTimeline(draft => {
        if (!draft.players[selectedPlayerId]) {
          const player = players.find(p => p.id === selectedPlayerId);
          draft.players[selectedPlayerId] = {
            playerId: selectedPlayerId,
            keyframes: [],
            pathType: 'straight',
            color: player?.color || '#3B82F6',
          };
        }

        const pw = draft.players[selectedPlayerId];
        const stepKeyframes = pw.keyframes.filter(kf => (kf.step ?? 1) === activeStep);
        if (stepKeyframes.length === 0 && keyframeTime > 0) {
          const player = players.find(p => p.id === selectedPlayerId);
          if (player) {
            pw.keyframes.push({ time: 0, x: player.x, y: player.y, step: activeStep });
          }
        }

        pw.keyframes.push({
          time: keyframeTime,
          x: refX,
          y: refY,
          step: activeStep,
        });

        pw.keyframes.sort((a, b) => (a.step ?? 1) - (b.step ?? 1) || a.time - b.time);
      });
    }

    setPlaybackState(draft => {
      draft.currentTime = Math.min(playbackState.currentTime + 1500, timeline.duration);
    });
  }, [isEditMode, isSavedStateUnknown, selectedEntityType, selectedPlayerId, containerSize, playbackState.currentTime, mutateTimeline, players, setPlaybackState, timeline.duration, timeline.steps, activeStep]);

  const handleKeyframeDrag = useCallback((playerId: number, keyframeIndex: number, newX: number, newY: number) => {
    setTimeline(draft => {
      const pw = draft.players[playerId];
      if (pw && pw.keyframes[keyframeIndex]) {
        pw.keyframes[keyframeIndex].x = newX;
        pw.keyframes[keyframeIndex].y = newY;
      }
    });
  }, [setTimeline]);

  const handleKeyframeDragEnd = useCallback(() => {
    pendingHistorySave.current = true;
    setIsDirty(true);
    setTimeline(draft => draft);
  }, [setTimeline]);

  const handleClearPath = useCallback((playerId: number) => {
    mutateTimeline(draft => {
      if (draft.players[playerId]) {
        draft.players[playerId].keyframes = [];
      }
    });
  }, [mutateTimeline]);

  const handleClearBallPath = useCallback(() => {
    mutateTimeline(draft => {
      draft.ball.keyframes = [];
    });
  }, [mutateTimeline]);

  const handleAiPlay = useCallback((result: GeneratePlayResponse) => {
    const generated = scriptToTimeline(result.script, players);
    setTimeline(() => generated);
    pendingHistorySave.current = true;
    setSelectedWalkthroughId(null);
    setWalkthroughName(result.script.name);
    setLastSavedAt(null);
    setIsDirty(true);
    setActiveStep(1);
    setPlaybackState(draft => {
      draft.currentTime = 0;
      draft.isPlaying = false;
    });
  }, [players, setTimeline, setPlaybackState]);

  const handleSelectEntityType = useCallback((type: 'player' | 'ball') => {
    setSelectedEntityType(type);
    if (type === 'ball') {
      setSelectedPlayerId(null);
    }
  }, []);

  const handleAddStep = useCallback(() => {
    mutateTimeline(draft => {
      const newStepNumber = draft.steps.length + 1;
      const newStepDuration = 3000;
      draft.steps.push({ stepNumber: newStepNumber, duration: newStepDuration });
      draft.duration = draft.steps.reduce((sum, s) => sum + s.duration, 0);
    });
    setActiveStep(timeline.steps.length + 1);
  }, [mutateTimeline, timeline.steps.length]);

  useEffect(() => {
    const area = pitchAreaRef.current;
    if (!area) return;
    const fitPitch = () => {
      const width = Math.min(area.clientWidth, area.clientHeight * (REFERENCE_WIDTH / REFERENCE_HEIGHT));
      setContainerSize({ width, height: width * (REFERENCE_HEIGHT / REFERENCE_WIDTH) });
    };
    fitPitch();
    const observer = new ResizeObserver(fitPitch);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  const handleSelectPlayer = useCallback((id: number | null) => {
    setSelectedPlayerId(id);
    if (id !== null) {
      setSelectedEntityType('player');
      setIsEditMode(true);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        handleUndo();
      }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      }
      else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
      }
      else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        setIsEditMode(prev => !prev);
      }
      else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setShowPaths(prev => !prev);
      }
      else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevFrame();
      }
      else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextFrame();
      }
      else if (e.key === '1') {
        e.preventDefault();
        handleSetSpeed(0.5);
      }
      else if (e.key === '2') {
        e.preventDefault();
        handleSetSpeed(1);
      }
      else if (e.key === '3') {
        e.preventDefault();
        handleSetSpeed(2);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePlay, handleRestart, handlePrevFrame, handleNextFrame, handleSetSpeed, handleUndo, handleRedo]);

  useEffect(() => {
    if (!playbackState.isPlaying) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      lastTimestampRef.current = 0;
      return;
    }

    const animate = (timestamp: number) => {
      if (!lastTimestampRef.current) {
        lastTimestampRef.current = timestamp;
      }

      const deltaTime = (timestamp - lastTimestampRef.current) * playbackState.speed;
      lastTimestampRef.current = timestamp;

      setPlaybackState(draft => {
        draft.currentTime += deltaTime;

        if (draft.currentTime >= timeline.duration) {
          if (draft.loop) {
            draft.currentTime = 0;
          } else {
            draft.currentTime = timeline.duration;
            draft.isPlaying = false;
          }
        }
      });

      if (playbackState.isPlaying) {
        animationFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [playbackState.isPlaying, playbackState.speed, timeline.duration, setPlaybackState, playbackState.loop]);

  const getPlayerPosition = (playerId: number) => {
    const playerWalkthrough = timeline.players[playerId];
    const player = players.find(p => p.id === playerId);
    const fallback = player ? { x: player.x, y: player.y } : { x: 0, y: 0 };

    if (!playerWalkthrough || playerWalkthrough.keyframes.length === 0) {
      return fallback;
    }

    const { currentStep, localTime } = getStepAndLocalTime(playbackState.currentTime, timeline.steps);
    return getInterpolatedPositionForStep(playerWalkthrough.keyframes, currentStep, localTime, fallback);
  };

  const getBallPosition = () => {
    const fallback = { x: 500, y: 350 };

    if (timeline.ball.keyframes.length === 0) {
      return fallback;
    }

    const { currentStep, localTime } = getStepAndLocalTime(playbackState.currentTime, timeline.steps);
    return getInterpolatedPositionForStep(timeline.ball.keyframes, currentStep, localTime, fallback);
  };

  const playerSize = containerSize.width > 768 ? 50 : 35;
  const ballSize = containerSize.width > 768 ? 30 : 20;

  const sidePanelTabs: TabItem<SidePanelTab>[] = [
    { key: 'ai', label: isAiBusy ? 'AI (working…)' : 'AI play', icon: Sparkles },
    { key: 'players', label: 'Players', icon: Users },
    { key: 'steps', label: 'Steps', icon: ListOrdered },
  ];

  const statusText = isLoadingSaved
    ? 'Loading…'
    : isDirty
      ? 'Unsaved changes'
      : lastSavedAt
        ? `Saved ${lastSavedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
        : '';

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <WalkthroughPicker
          walkthroughs={savedWalkthroughs ?? []}
          selectedId={selectedWalkthroughId}
          name={walkthroughName}
          disabled={isSavedStateUnknown || isSaving || deleteWalkthrough.isPending}
          onSelect={(id) => requestAction({ kind: 'switch', id })}
          onNameChange={(name) => {
            setWalkthroughName(name);
            setIsDirty(true);
          }}
          onNew={() => requestAction({ kind: 'new' })}
          onDelete={() => requestAction({ kind: 'delete' })}
        />
        <div className="flex items-center gap-2">
          {failedToLoadSaved ? (
            <p className="flex items-center gap-2 text-sm text-danger-600" role="alert">
              Couldn't load saved walkthroughs.
              <button type="button" onClick={() => void retryLoadSaved()} className="font-medium underline">
                Retry
              </button>
            </p>
          ) : (
            statusText && (
              <span className={`text-xs ${isDirty ? 'text-accent-700' : 'text-neutral-500'}`}>{statusText}</span>
            )
          )}
          <Button variant="ghost" size="sm" onClick={() => setShowPaths(!showPaths)} title="Show or hide paths (P)">
            {showPaths ? <EyeOff className="mr-1.5 h-4 w-4" /> : <Eye className="mr-1.5 h-4 w-4" />}
            Paths
          </Button>
          <Button size="sm" onClick={handleSaveWalkthrough} loading={isSaving} disabled={isSavedStateUnknown}>
            <Save className="mr-1.5 h-4 w-4" />
            Save
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div ref={pitchAreaRef} className="flex min-h-0 flex-1 items-center justify-center">
            <div
              ref={containerRef}
              onClick={handleFieldClick}
              className={`relative overflow-hidden rounded-lg bg-[#4fa52a] shadow-sm ${isEditMode ? 'cursor-crosshair' : ''}`}
              style={{ width: containerSize.width, height: containerSize.height }}
            >
              <Field isMobile={containerSize.width < 768} />

              {showPaths && (
                <PathOverlay
                  timeline={timeline}
                  width={containerSize.width}
                  height={containerSize.height}
                  referenceWidth={REFERENCE_WIDTH}
                  referenceHeight={REFERENCE_HEIGHT}
                  showPaths={showPaths}
                  onKeyframeDrag={handleKeyframeDrag}
                  onKeyframeDragEnd={handleKeyframeDragEnd}
                />
              )}

              {players.map(player => (
                <AnimatedPlayer
                  key={player.id}
                  player={player}
                  position={getPlayerPosition(player.id)}
                  referenceWidth={REFERENCE_WIDTH}
                  referenceHeight={REFERENCE_HEIGHT}
                  containerWidth={containerSize.width}
                  containerHeight={containerSize.height}
                  playerSize={playerSize}
                  isPlaying={playbackState.isPlaying}
                />
              ))}

              <AnimatedBall
                position={getBallPosition()}
                referenceWidth={REFERENCE_WIDTH}
                referenceHeight={REFERENCE_HEIGHT}
                containerWidth={containerSize.width}
                containerHeight={containerSize.height}
                ballSize={ballSize}
                isPlaying={playbackState.isPlaying}
              />

              {isEditMode && (
                <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white">
                  Editing step {activeStep}
                  {selectedEntityType === 'ball'
                    ? ': click to move the ball'
                    : selectedPlayerId
                      ? `: click to move ${players.find(p => p.id === selectedPlayerId)?.name || 'the player'}`
                      : ': pick a player in the Players tab'}
                </span>
              )}
            </div>
          </div>

          <WalkthroughControls
            isPlaying={playbackState.isPlaying}
            currentTime={playbackState.currentTime}
            duration={timeline.duration}
            speed={playbackState.speed}
            loop={playbackState.loop}
            onTogglePlay={handleTogglePlay}
            onRestart={handleRestart}
            onPrevFrame={handlePrevFrame}
            onNextFrame={handleNextFrame}
            onGoToEnd={handleGoToEnd}
            onSeek={handleSeek}
            onSetSpeed={handleSetSpeed}
            onToggleLoop={handleToggleLoop}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
        </div>

        <aside className="flex w-80 shrink-0 flex-col rounded-xl border border-neutral-200 bg-surface xl:w-96">
          <div className="border-b border-neutral-200 px-4">
            <Tabs items={sidePanelTabs} activeKey={sidePanelTab} onChange={setSidePanelTab} ariaLabel="Walkthrough tools" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <div className={sidePanelTab === 'ai' ? '' : 'hidden'}>
              {!isSavedStateUnknown && (
                <AiPlayPanel players={players} onPlayGenerated={handleAiPlay} onBusyChange={setIsAiBusy} />
              )}
            </div>
            {sidePanelTab === 'players' && (
              <PlayersTab
                players={players}
                selectedPlayerId={selectedPlayerId}
                selectedEntityType={selectedEntityType}
                isEditMode={isEditMode}
                onToggleEditMode={() => setIsEditMode(!isEditMode)}
                onSelectPlayer={handleSelectPlayer}
                onSelectBall={() => {
                  handleSelectEntityType('ball');
                  setIsEditMode(true);
                }}
                onClearPath={handleClearPath}
                onClearBallPath={handleClearBallPath}
              />
            )}
            {sidePanelTab === 'steps' && (
              <div className="space-y-4">
                <StepSelector steps={timeline.steps} activeStep={activeStep} onStepChange={setActiveStep} onAddStep={handleAddStep} />
                <WalkthroughTimeline
                  players={players}
                  timeline={timeline}
                  currentTime={playbackState.currentTime}
                  onSeek={handleSeek}
                  embedded
                />
              </div>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        isOpen={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (action) void runAction(action);
        }}
        title={pendingAction?.kind === 'delete' ? 'Delete this walkthrough?' : 'Discard unsaved changes?'}
        message={pendingAction?.kind === 'delete'
          ? `"${walkthroughName || 'This walkthrough'}" will be removed for everyone on the team.`
          : 'Your changes to this walkthrough have not been saved and will be lost.'}
        confirmText={pendingAction?.kind === 'delete' ? 'Delete' : 'Discard'}
        isLoading={deleteWalkthrough.isPending}
      />
    </div>
  );
};
