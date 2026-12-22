import { useCallback, useEffect, useRef, useState } from "react";
import { useImmer } from "use-immer";
import { toast } from "react-toastify";
import { CheckCircle2, Loader2, Redo2, Undo2, AlertCircle } from "lucide-react";
import { useDeletePlayersInFormations, useEditPlayersInFormations, usePlayersByFormationId } from "../../hooks/usePlayersInFormation";
import { PlayersInFormationDTO } from "../../types/dtos";
import { Card } from "../ui";
import { LoadingSpinner } from "../LoadingPage";
import { EditPlayerModal } from "./EditPlayerModal";
import { EnhancedPlayer } from "./EnhancedPlayer";
import { Field } from "./Field";
import { SoccerBall } from "./SoccerBall";

interface PitchComponentProps {
  formationId: number;
  canEdit: boolean;
}

type SaveState = "idle" | "saving" | "saved" | "error";

interface HistoryState {
  entries: PlayersInFormationDTO[][];
  index: number;
}

const REFERENCE_WIDTH = 1000;
const REFERENCE_HEIGHT = 700;
const MAX_HISTORY = 50;
const DRAG_THRESHOLD_PX = 3;
const MOBILE_BREAKPOINT = 768;

const clone = (players: PlayersInFormationDTO[]) => players.map((player) => ({ ...player }));
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const samePlayer = (a: PlayersInFormationDTO, b: PlayersInFormationDTO) =>
  a.x === b.x && a.y === b.y && a.name === b.name && a.role === b.role && a.color === b.color && a.note === b.note;

const jerseyColorFor = (player: PlayersInFormationDTO) => player.color || (player.positionId > 11 ? "#FF0000" : "#0000FF");

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export const PitchComponent = ({ formationId, canEdit }: PitchComponentProps) => {
  const { data: serverPlayers, isLoading } = usePlayersByFormationId(formationId);
  const editPlayer = useEditPlayersInFormations();
  const deletePlayer = useDeletePlayersInFormations();

  const [players, setPlayers] = useImmer<PlayersInFormationDTO[]>([]);
  const [history, setHistory] = useState<HistoryState>({ entries: [], index: -1 });
  const [selectedPlayer, setSelectedPlayer] = useState<PlayersInFormationDTO | null>(null);
  const [ball, setBall] = useState({ x: REFERENCE_WIDTH / 2, y: REFERENCE_HEIGHT / 2 });
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [saveState, setSaveState] = useState<SaveState>("idle");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRefs = useRef<Record<number, HTMLDivElement>>({});
  const playersRef = useRef(players);
  const loadedFormationRef = useRef<number | null>(null);
  const savesInFlight = useRef(0);
  const unsavedPlayerIds = useRef<Set<number>>(new Set());
  const lastSaveByPlayer = useRef<Map<number, Promise<unknown>>>(new Map());
  playersRef.current = players;

  const isMobile = containerSize.width > 0 && containerSize.width < MOBILE_BREAKPOINT;
  const toScreenX = (x: number) => (containerSize.width ? (x / REFERENCE_WIDTH) * containerSize.width : x);
  const toScreenY = (y: number) => (containerSize.height ? (y / REFERENCE_HEIGHT) * containerSize.height : y);
  const toReferenceX = useCallback((x: number) => (containerSize.width ? (x / containerSize.width) * REFERENCE_WIDTH : x), [containerSize.width]);
  const toReferenceY = useCallback((y: number) => (containerSize.height ? (y / containerSize.height) * REFERENCE_HEIGHT : y), [containerSize.height]);

  useEffect(() => {
    if (!serverPlayers || loadedFormationRef.current === formationId) return;
    loadedFormationRef.current = formationId;
    setPlayers(clone(serverPlayers));
    setHistory({ entries: [clone(serverPlayers)], index: 0 });
  }, [serverPlayers, formationId, setPlayers]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [isLoading]);

  const savePlayerInOrder = useCallback(
    (player: PlayersInFormationDTO) => {
      const previous = lastSaveByPlayer.current.get(player.id) ?? Promise.resolve();
      const next = previous.catch(() => undefined).then(() => editPlayer.mutateAsync(player));
      lastSaveByPlayer.current.set(player.id, next);
      return next;
    },
    [editPlayer]
  );

  const persist = useCallback(
    async (changed: PlayersInFormationDTO[]) => {
      const changedIds = new Set(changed.map((player) => player.id));
      const previouslyFailed = playersRef.current.filter((player) => unsavedPlayerIds.current.has(player.id) && !changedIds.has(player.id));
      const batch = [...changed, ...previouslyFailed];
      if (batch.length === 0) return;

      savesInFlight.current += 1;
      setSaveState("saving");
      const results = await Promise.allSettled(batch.map(savePlayerInOrder));
      savesInFlight.current -= 1;

      let anyFailed = false;
      results.forEach((result, index) => {
        const playerId = batch[index]?.id;
        if (playerId === undefined) return;
        if (result.status === "fulfilled") {
          unsavedPlayerIds.current.delete(playerId);
        } else {
          unsavedPlayerIds.current.add(playerId);
          anyFailed = true;
        }
      });

      if (anyFailed) toast.error("Couldn't save some changes. Use Retry or try again shortly.");
      if (unsavedPlayerIds.current.size > 0) setSaveState("error");
      else if (savesInFlight.current === 0) setSaveState("saved");
    },
    [savePlayerInOrder]
  );

  const retryUnsaved = () => void persist([]);

  const pushHistory = useCallback((next: PlayersInFormationDTO[]) => {
    setHistory((current) => {
      const entries = [...current.entries.slice(0, current.index + 1), clone(next)].slice(-MAX_HISTORY);
      return { entries, index: entries.length - 1 };
    });
  }, []);

  const commitPlayers = useCallback(
    (next: PlayersInFormationDTO[]) => {
      const previous = playersRef.current;
      const changed = next.filter((player) => {
        const before = previous.find((p) => p.id === player.id);
        return !before || !samePlayer(before, player);
      });
      setPlayers(next);
      pushHistory(next);
      void persist(changed);
    },
    [persist, pushHistory, setPlayers]
  );

  const jumpToHistory = useCallback(
    (index: number) => {
      const snapshot = history.entries[index];
      if (!snapshot) return;
      const previous = playersRef.current;
      const changed = snapshot.filter((player) => {
        const before = previous.find((p) => p.id === player.id);
        return before && !samePlayer(before, player);
      });
      setHistory((current) => ({ ...current, index }));
      setPlayers(clone(snapshot));
      void persist(changed);
    },
    [history.entries, persist, setPlayers]
  );

  const canUndo = canEdit && history.index > 0;
  const canRedo = canEdit && history.index < history.entries.length - 1;
  const undo = useCallback(() => canUndo && jumpToHistory(history.index - 1), [canUndo, history.index, jumpToHistory]);
  const redo = useCallback(() => canRedo && jumpToHistory(history.index + 1), [canRedo, history.index, jumpToHistory]);

  useEffect(() => {
    if (!canEdit) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || !(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canEdit, undo, redo]);

  const beginDrag = (
    startEvent: React.MouseEvent | React.TouchEvent,
    onMove: (x: number, y: number) => void,
    onEnd: (x: number, y: number) => void
  ) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || !canEdit || selectedPlayer) return;
    startEvent.preventDefault();

    const pointOf = (source: { clientX: number; clientY: number }) => ({
      x: clamp(source.clientX - rect.left, 0, rect.width),
      y: clamp(source.clientY - rect.top, 0, rect.height),
    });
    const startSource = "touches" in startEvent ? startEvent.touches[0] : startEvent;
    if (!startSource) return;
    const start = pointOf(startSource);
    let last = start;
    let moved = false;

    const handleMove = (ev: MouseEvent | TouchEvent) => {
      const source = "touches" in ev ? ev.touches[0] : ev;
      if (!source) return;
      if ("touches" in ev) ev.preventDefault();
      last = pointOf(source);
      if (!moved && Math.hypot(last.x - start.x, last.y - start.y) < DRAG_THRESHOLD_PX) return;
      moved = true;
      onMove(last.x, last.y);
    };
    const handleEnd = () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleEnd);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleEnd);
      if (moved) onEnd(last.x, last.y);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleEnd);
    window.addEventListener("touchmove", handleMove, { passive: false });
    window.addEventListener("touchend", handleEnd);
  };

  const startPlayerDrag = (e: React.MouseEvent | React.TouchEvent, playerId: number) =>
    beginDrag(
      e,
      (x, y) => {
        const element = playerRefs.current[playerId];
        if (element) {
          element.style.left = `${x}px`;
          element.style.top = `${y}px`;
        }
      },
      (x, y) => {
        const next = playersRef.current.map((player) =>
          player.id === playerId ? { ...player, x: toReferenceX(x), y: toReferenceY(y) } : player
        );
        commitPlayers(next);
      }
    );

  const startBallDrag = (e: React.MouseEvent | React.TouchEvent) =>
    beginDrag(
      e,
      (x, y) => setBall({ x: toReferenceX(x), y: toReferenceY(y) }),
      () => undefined
    );

  const savePlayerDetails = (updated: PlayersInFormationDTO) => {
    commitPlayers(playersRef.current.map((player) => (player.id === updated.id ? updated : player)));
    setSelectedPlayer(null);
  };

  const removePlayer = async (player: PlayersInFormationDTO) => {
    try {
      await deletePlayer.mutateAsync(player.id);
      const remaining = playersRef.current.filter((p) => p.id !== player.id);
      unsavedPlayerIds.current.delete(player.id);
      setPlayers(remaining);
      setHistory({ entries: [clone(remaining)], index: 0 });
      setSelectedPlayer(null);
      toast.success(`${player.name || "Player"} removed from the formation.`);
    } catch {
      toast.error("Couldn't remove the player. Please try again.");
    }
  };

  if (isLoading) return <LoadingSpinner label="Loading formation..." />;

  const sortedPlayers = [...players].sort((a, b) => a.positionId - b.positionId);
  const playerSize = isMobile ? 34 : 44;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-neutral-500">
            {canEdit ? "Drag players to reposition them. Changes save automatically." : "View only. Your coaches can edit this formation."}
          </p>
          {canEdit && (
            <div className="flex items-center gap-3">
              <SaveIndicator state={saveState} onRetry={retryUnsaved} />
              <div className="flex gap-1">
                <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
                  <Undo2 className="h-4 w-4" />
                </IconButton>
                <IconButton label="Redo (Ctrl+Y)" onClick={redo} disabled={!canRedo}>
                  <Redo2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          )}
        </div>

        <div ref={containerRef} className="relative mx-auto aspect-[10/7] w-full overflow-hidden rounded-lg">
          <Field isMobile={isMobile} />
          <SoccerBall
            x={toScreenX(ball.x)}
            y={toScreenY(ball.y)}
            canManageFormations={canEdit}
            onMouseDown={startBallDrag}
            onTouchStart={startBallDrag}
          />
          {players.map((player) => (
            <EnhancedPlayer
              key={player.id}
              player={player}
              scaledX={toScreenX(player.x)}
              scaledY={toScreenY(player.y)}
              playerSize={playerSize}
              isMobile={isMobile}
              canManageFormations={canEdit}
              onMouseDown={(e) => startPlayerDrag(e, player.id)}
              onTouchStart={(e) => startPlayerDrag(e, player.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setSelectedPlayer(player);
              }}
              playerRef={(element) => {
                if (element) playerRefs.current[player.id] = element;
              }}
            />
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="mb-1 text-sm font-semibold text-neutral-900">Players</h2>
        <p className="mb-3 text-xs text-neutral-500">{canEdit ? "Click a player to rename, recolour or add notes." : "Hover a name to see notes."}</p>
        <ul className="max-h-[520px] space-y-1 overflow-y-auto">
          {sortedPlayers.map((player) => (
            <li key={player.id}>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setSelectedPlayer(player)}
                title={player.note || undefined}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-neutral-50 disabled:cursor-default disabled:hover:bg-transparent"
              >
                <span
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: jerseyColorFor(player) }}
                >
                  {player.positionId}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-neutral-900">{player.name || "Unnamed"}</span>
                  {player.role && <span className="block truncate text-xs text-neutral-500">{player.role}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {selectedPlayer && (
        <EditPlayerModal
          player={selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
          onSave={savePlayerDetails}
          onDelete={removePlayer}
          isDeleting={deletePlayer.isPending}
        />
      )}
    </div>
  );
};

const IconButton = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled: boolean; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
  >
    {children}
  </button>
);

const SaveIndicator = ({ state, onRetry }: { state: SaveState; onRetry: () => void }) => {
  if (state === "idle") return null;
  if (state === "error") {
    return (
      <span className="flex items-center gap-2 text-xs font-medium text-danger-600" aria-live="polite">
        <AlertCircle className="h-3.5 w-3.5" />
        Not saved
        <button type="button" onClick={onRetry} className="rounded px-1.5 py-0.5 underline hover:bg-danger-50">
          Retry
        </button>
      </span>
    );
  }
  const content = {
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, label: "Saving...", tone: "text-neutral-500" },
    saved: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, label: "Saved", tone: "text-primary-700" },
  }[state];
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${content.tone}`} aria-live="polite">
      {content.icon}
      {content.label}
    </span>
  );
};
