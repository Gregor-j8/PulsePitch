import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Minus, Plus, Redo2, Trash2, Undo2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { PlayControls } from './PlayControls';
import { PlayStage } from './PlayStage';
import { usePlayback } from './usePlayback';
import { useDraftHistory } from './useDraftHistory';
import {
  BALL_ACTIONS,
  BallAction,
  EntityTarget,
  Point,
  SETUP_STAGE,
  TeamFilter,
  addStep,
  attachBallToNearestPlayer,
  createEmptyDraft,
  detectBallAction,
  draftToTimeline,
  frameAtTime,
  getStepStart,
  getStepStartTime,
  getTotalDuration,
  moveEntity,
  moveGroup,
  moveStart,
  removeStep,
  setBallActionOverride,
  setRunCurve,
  setStepDuration,
  setStepNote,
  teamOfPlayer,
  timelineToDraft,
} from './playModel';
import { AiPlayPanel } from './AiPlayPanel';
import { scriptToDraft } from './aiPlay';
import { GeneratePlayResponse } from '../../../managers/PlayGeneratorManager';
import { useCreateWalkthrough, useUpdateWalkthrough } from '../../../hooks/useWalkthroughPlanner';
import { PlayersInFormationDTO, WalkthroughPlannerDTO } from '../../../types';

interface PlayEditorProps {
  formationId: number;
  players: PlayersInFormationDTO[];
  play: WalkthroughPlannerDTO | null;
  onClose: () => void;
}

const DEFAULT_PLAY_NAME = 'New play';
const DURATION_STEP_MS = 500;
const AUTO_ACTION = 'auto';

const ACTION_LABELS: Record<BallAction, string> = {
  dribble: 'Dribble',
  pass: 'Pass',
  shot: 'Shot',
};

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

export const PlayEditor = ({ formationId, players, play, onClose }: PlayEditorProps) => {
  const history = useDraftHistory(
    () => (play ? timelineToDraft(play.timeline, players) : null) ?? createEmptyDraft(players)
  );
  const draft = history.present;

  const [name, setName] = useState(play?.name ?? DEFAULT_PLAY_NAME);
  const [description, setDescription] = useState(play?.description ?? '');
  const [savedPlayId, setSavedPlayId] = useState<number | null>(play?.id ?? null);
  const [requestedStage, setRequestedStage] = useState(play ? 0 : SETUP_STAGE);
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('both');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDeleteMove, setConfirmDeleteMove] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const createPlay = useCreateWalkthrough();
  const updatePlay = useUpdateWalkthrough();
  const isSaving = createPlay.isPending || updatePlay.isPending;

  const activeStage = Math.min(requestedStage, draft.steps.length - 1);
  const isSetupStage = activeStage === SETUP_STAGE;
  const activeStep = isSetupStage ? null : draft.steps[activeStage]!;

  const totalDuration = getTotalDuration(draft);
  const timeline = useMemo(() => draftToTimeline(draft, players), [draft, players]);
  const playback = usePlayback(totalDuration);

  const teamChips = useMemo(() => {
    const firstOfTeam = (team: 'A' | 'B') => players.find((player) => teamOfPlayer(player) === team);
    return [
      { key: 'both' as TeamFilter, label: 'Both teams', color: null },
      { key: 'A' as TeamFilter, label: 'Team 1', color: firstOfTeam('A')?.color ?? null },
      { key: 'B' as TeamFilter, label: 'Team 2', color: firstOfTeam('B')?.color ?? null },
    ];
  }, [players]);

  const markers = useMemo(
    () => draft.steps.map((_, index) => ({ timeMs: getStepStartTime(draft, index), label: `Move ${index + 1}` })),
    [draft]
  );

  const markDirty = () => setIsDirty(true);

  const stopPreview = useCallback(() => {
    playback.reset();
    setIsPreviewing(false);
  }, [playback]);

  const goToStage = useCallback(
    (stage: number) => {
      stopPreview();
      setSelectedIds([]);
      setRequestedStage(stage);
    },
    [stopPreview]
  );

  const handleMove = (target: EntityTarget, point: Point) => {
    history.replace((current) =>
      isSetupStage ? moveStart(current, target, point) : moveEntity(current, activeStage, target, point)
    );
    markDirty();
  };

  const handleMoveGroup = (playerIds: number[], delta: Point) => {
    history.replace((current) => moveGroup(current, activeStage, playerIds, delta));
    markDirty();
  };

  const handleCurveChange = (playerId: number, curve: Point) => {
    history.replace((current) => setRunCurve(current, activeStage, playerId, curve));
    markDirty();
  };

  const handleStraightenRun = (playerId: number) => {
    history.commit((current) => setRunCurve(current, activeStage, playerId, null));
    markDirty();
  };

  const handleGestureEnd = (target: EntityTarget | null, grabRadius: number) => {
    if (target === 'ball') {
      history.replace((current) => attachBallToNearestPlayer(current, activeStage, grabRadius));
    }
    history.endGesture();
  };

  const goToPreviousMove = useCallback(() => {
    goToStage(Math.max(SETUP_STAGE, activeStage - 1));
  }, [goToStage, activeStage]);

  const goToFollowingMove = useCallback(() => {
    goToStage(Math.min(draft.steps.length - 1, activeStage + 1));
  }, [goToStage, activeStage, draft.steps.length]);

  const goToNextMove = () => {
    if (isSetupStage || activeStage < draft.steps.length - 1) {
      goToStage(activeStage + 1);
      return;
    }
    history.commit(addStep);
    goToStage(draft.steps.length);
    markDirty();
  };

  const changeMoveLength = (deltaMs: number) => {
    if (!activeStep) return;
    history.commit((current) => setStepDuration(current, activeStage, activeStep.durationMs + deltaMs));
    markDirty();
  };

  const changeBallAction = (value: string) => {
    const action = value === AUTO_ACTION ? null : (value as BallAction);
    history.commit((current) => setBallActionOverride(current, activeStage, action));
    markDirty();
  };

  const handleAiPlay = (result: GeneratePlayResponse) => {
    history.commit(() => scriptToDraft(result.script, players));
    if (!name.trim() || name === DEFAULT_PLAY_NAME) setName(result.script.name);
    if (!description.trim()) setDescription(result.script.description);
    goToStage(0);
    markDirty();
  };

  const deleteMove = () => {
    history.commit((current) => removeStep(current, activeStage));
    goToStage(Math.max(0, activeStage - 1));
    setConfirmDeleteMove(false);
    markDirty();
  };

  const startPreview = useCallback(() => {
    setIsPreviewing(true);
    playback.restart();
  }, [playback]);

  const handlePlay = useCallback(() => {
    if (isPreviewing) {
      playback.play();
    } else {
      startPreview();
    }
  }, [isPreviewing, playback, startPreview]);

  const handleSeek = (timeMs: number) => {
    setIsPreviewing(true);
    playback.pause();
    playback.seek(timeMs);
  };

  const handleUndo = useCallback(() => {
    history.undo();
    markDirty();
  }, [history]);

  const handleRedo = useCallback(() => {
    history.redo();
    markDirty();
  }, [history]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const isModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (isModifier && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (isModifier && key === 'y') {
        event.preventDefault();
        handleRedo();
      } else if (event.key === ' ') {
        event.preventDefault();
        if (playback.isPlaying) {
          playback.pause();
        } else {
          handlePlay();
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToPreviousMove();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToFollowingMove();
      } else if (event.key === 'Escape') {
        setSelectedIds([]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, handlePlay, playback, goToPreviousMove, goToFollowingMove]);

  const handleSave = async () => {
    setSaveError(null);
    const payload: Partial<WalkthroughPlannerDTO> = {
      formationId,
      name: name.trim() || DEFAULT_PLAY_NAME,
      description: description.trim() || undefined,
      duration: totalDuration,
      timeline,
    };

    try {
      if (savedPlayId) {
        await updatePlay.mutateAsync({ id: savedPlayId, data: payload });
      } else {
        const created = await createPlay.mutateAsync(payload);
        setSavedPlayId(created.id);
      }
      setIsDirty(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save the play.');
    }
  };

  const handleBack = () => {
    if (isDirty) {
      setConfirmLeave(true);
    } else {
      onClose();
    }
  };

  const visiblePositions = isPreviewing
    ? frameAtTime(draft, playback.currentTime).snapshot
    : isSetupStage
      ? draft.start
      : activeStep!.end;
  const ghostFrom = isPreviewing || isSetupStage ? undefined : getStepStart(draft, activeStage);
  const isLastMove = activeStage === draft.steps.length - 1;
  const autoAction = activeStep ? detectBallAction(getStepStart(draft, activeStage), activeStep.end) : null;
  const scrubberTime = isPreviewing
    ? playback.currentTime
    : isSetupStage
      ? 0
      : getStepStartTime(draft, activeStage) + activeStep!.durationMs;
  const hintText = isPreviewing
    ? 'Previewing. Use the move arrows or a numbered marker to keep editing.'
    : isSetupStage
      ? 'Drag players and the ball to where they start. Drop the ball on a player to give it to them.'
      : 'Drag players to where they end up. Drag a run’s midpoint handle to curve it (double-click to straighten). Drag on empty grass to select a group.';

  return (
    <div className="space-y-4 mx-auto w-full max-w-[1200px] px-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={handleBack}>
          ← Back
        </Button>
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            markDirty();
          }}
          placeholder="Play name"
          aria-label="Play name"
          className="flex-1 min-w-[200px] max-w-md px-3 py-2 border border-neutral-300 rounded-lg text-neutral-900 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={handleUndo} disabled={!history.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 className="w-4 h-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={handleRedo} disabled={!history.canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Redo2 className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1" />
        {saveError && <span className="text-sm text-danger-600">{saveError}</span>}
        {!isDirty && savedPlayId && !isSaving && <span className="text-sm text-neutral-500">Saved</span>}
        <Button variant="primary" onClick={handleSave} loading={isSaving} disabled={!isDirty && !!savedPlayId}>
          Save
        </Button>
      </div>

      <textarea
        value={description}
        onChange={(event) => {
          setDescription(event.target.value);
          markDirty();
        }}
        placeholder="Description (optional): what this play is for and when to use it"
        aria-label="Play description"
        rows={2}
        className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-primary-500"
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 bg-neutral-100 rounded-lg p-1">
          {teamChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => {
                setTeamFilter(chip.key);
                setSelectedIds([]);
              }}
              className={`flex items-center gap-2 px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                teamFilter === chip.key ? 'bg-white shadow text-neutral-900' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {chip.color && (
                <span className="inline-block w-3 h-3 rounded-full border border-white" style={{ background: chip.color }} />
              )}
              {chip.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-neutral-500 flex-1">{hintText}</p>
        {selectedIds.length > 0 && (
          <span className="text-sm font-medium text-primary-700">
            {selectedIds.length} selected · Esc to clear
          </span>
        )}
      </div>

      <PlayStage
        players={players}
        positions={visiblePositions}
        isPlaying={isPreviewing && playback.isPlaying}
        ghostFrom={ghostFrom}
        curves={isPreviewing || !activeStep ? undefined : activeStep.curves}
        editableTeam={teamFilter}
        selectedIds={selectedIds}
        onMove={isPreviewing ? undefined : handleMove}
        onMoveGroup={handleMoveGroup}
        onCurveChange={isSetupStage ? undefined : handleCurveChange}
        onStraightenRun={handleStraightenRun}
        onSelectionChange={setSelectedIds}
        onGestureStart={history.beginGesture}
        onGestureEnd={handleGestureEnd}
      />

      <div className="flex flex-wrap items-center gap-3 bg-white border border-neutral-200 rounded-lg px-4 py-3">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={goToPreviousMove} disabled={isSetupStage} aria-label="Previous move">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-semibold text-neutral-900 w-36 text-center">
            {isSetupStage ? 'Starting positions' : `Move ${activeStage + 1} of ${draft.steps.length}`}
          </span>
          <Button size="sm" variant="ghost" onClick={goToFollowingMove} disabled={isLastMove} aria-label="Next move without adding">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {activeStep && (
          <div className="flex items-center gap-1" title="How long this move takes">
            <Button size="sm" variant="ghost" onClick={() => changeMoveLength(-DURATION_STEP_MS)} aria-label="Make move shorter">
              <Minus className="w-4 h-4" />
            </Button>
            <span className="text-sm text-neutral-700 w-12 text-center tabular-nums">
              {(activeStep.durationMs / 1000).toFixed(1)}s
            </span>
            <Button size="sm" variant="ghost" onClick={() => changeMoveLength(DURATION_STEP_MS)} aria-label="Make move longer">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        )}

        {activeStep && (
          <label className="flex items-center gap-2 text-sm text-neutral-600">
            Ball
            <select
              value={activeStep.ballActionOverride ?? AUTO_ACTION}
              onChange={(event) => changeBallAction(event.target.value)}
              className="px-2 py-1 border border-neutral-300 rounded-md text-neutral-900 bg-white"
            >
              <option value={AUTO_ACTION}>Auto ({autoAction ? ACTION_LABELS[autoAction] : 'no ball move'})</option>
              {BALL_ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {ACTION_LABELS[action]}
                </option>
              ))}
            </select>
          </label>
        )}

        {activeStep && draft.steps.length > 1 && (
          <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteMove(true)} aria-label="Delete this move">
            <Trash2 className="w-4 h-4" />
          </Button>
        )}

        <div className="flex-1" />

        <Button variant="primary" onClick={goToNextMove}>
          {isSetupStage ? 'Start first move' : isLastMove ? 'Add next move' : 'Next move'}
          <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {activeStep && (
        <textarea
          value={activeStep.note}
          onFocus={history.beginGesture}
          onBlur={history.endGesture}
          onChange={(event) => {
            const note = event.target.value;
            history.replace((current) => setStepNote(current, activeStage, note));
            markDirty();
          }}
          placeholder={`Coaching note for move ${activeStage + 1} (optional), e.g. "9 checks short, 10 spins in behind"`}
          aria-label={`Note for move ${activeStage + 1}`}
          rows={2}
          className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      )}

      <PlayControls
        isPlaying={playback.isPlaying}
        currentTime={scrubberTime}
        durationMs={totalDuration}
        speed={playback.speed}
        onPlay={handlePlay}
        onPause={playback.pause}
        onRestart={startPreview}
        onSeek={handleSeek}
        onSpeedChange={playback.setSpeed}
        markers={markers}
        activeMarkerIndex={isPreviewing ? undefined : activeStage}
        onMarkerClick={goToStage}
      />

      <p className="text-xs text-neutral-400">
        Shortcuts: Space play/pause · ← → change move · Ctrl+Z undo · Ctrl+Shift+Z redo · Shift-click to add to selection
      </p>

      <AiPlayPanel players={players} onPlayGenerated={handleAiPlay} />

      <ConfirmDialog
        isOpen={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={onClose}
        title="Discard changes?"
        message="This play has unsaved changes. If you leave now they will be lost."
        confirmText="Discard"
        cancelText="Keep editing"
      />
      <ConfirmDialog
        isOpen={confirmDeleteMove}
        onClose={() => setConfirmDeleteMove(false)}
        onConfirm={deleteMove}
        title={`Delete move ${activeStage + 1}?`}
        message="The positions you set in this move will be removed."
        confirmText="Delete move"
      />
    </div>
  );
};
