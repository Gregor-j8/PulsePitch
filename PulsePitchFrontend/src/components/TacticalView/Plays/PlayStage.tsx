import { useEffect, useRef, useState } from 'react';
import { Field } from '../Field';
import { AnimatedPlayer } from '../WalkthroughPlanner/AnimatedPlayer';
import { AnimatedBall } from '../WalkthroughPlanner/AnimatedBall';
import { PlayersInFormationDTO } from '../../../types';
import {
  EntityTarget,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  Point,
  Snapshot,
  TeamFilter,
  pointOnRun,
  teamOfPlayer,
} from './playModel';

interface PlayStageProps {
  players: PlayersInFormationDTO[];
  positions: Snapshot;
  isPlaying: boolean;
  ghostFrom?: Snapshot;
  curves?: Record<number, Point>;
  editableTeam?: TeamFilter;
  selectedIds?: number[];
  onMove?: (target: EntityTarget, point: Point) => void;
  onMoveGroup?: (playerIds: number[], delta: Point) => void;
  onCurveChange?: (playerId: number, curve: Point) => void;
  onStraightenRun?: (playerId: number) => void;
  onSelectionChange?: (playerIds: number[]) => void;
  onGestureStart?: () => void;
  onGestureEnd?: (target: EntityTarget | null, grabRadius: number) => void;
}

type DragState =
  | { kind: 'entity'; target: EntityTarget; offset: Point }
  | { kind: 'group'; playerIds: number[]; last: Point }
  | { kind: 'curve'; playerId: number }
  | { kind: 'box'; origin: Point };

interface Run {
  id: string;
  playerId: number | null;
  from: Point;
  to: Point;
  curve?: Point;
}

const MOVE_THRESHOLD = 1;
const DIMMED_OPACITY = 0.3;
const GRAB_RADIUS_FACTOR = 0.9;
const HANDLE_RADIUS = 9;
const HANDLE_GRAB_PX = 14;
const MIN_BOX_SIZE = 4;

const clampToField = (point: Point): Point => ({
  x: Math.min(FIELD_WIDTH, Math.max(0, point.x)),
  y: Math.min(FIELD_HEIGHT, Math.max(0, point.y)),
});

const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

const runPath = (run: Run): string =>
  run.curve
    ? `M ${run.from.x} ${run.from.y} Q ${run.curve.x} ${run.curve.y} ${run.to.x} ${run.to.y}`
    : `M ${run.from.x} ${run.from.y} L ${run.to.x} ${run.to.y}`;

export const PlayStage = ({
  players,
  positions,
  isPlaying,
  ghostFrom,
  curves = {},
  editableTeam = 'both',
  selectedIds = [],
  onMove,
  onMoveGroup,
  onCurveChange,
  onStraightenRun,
  onSelectionChange,
  onGestureStart,
  onGestureEnd,
}: PlayStageProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hovered, setHovered] = useState<EntityTarget | null>(null);
  const [hoveredHandle, setHoveredHandle] = useState<number | null>(null);
  const [dragging, setDragging] = useState<EntityTarget | null>(null);
  const [box, setBox] = useState<{ from: Point; to: Point } | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0]!.contentRect;
      setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const playerSize = size.width > 768 ? 50 : 35;
  const ballSize = size.width > 768 ? 30 : 20;
  const pixelsPerFieldUnit = size.width / FIELD_WIDTH || 1;
  const grabRadius = (playerSize * GRAB_RADIUS_FACTOR) / pixelsPerFieldUnit;
  const handleGrabRadius = HANDLE_GRAB_PX / pixelsPerFieldUnit;
  const toPixelX = (x: number) => (x / FIELD_WIDTH) * size.width;
  const toPixelY = (y: number) => (y / FIELD_HEIGHT) * size.height;

  const isPlayerEditable = (player: PlayersInFormationDTO) =>
    editableTeam === 'both' || teamOfPlayer(player) === editableTeam;
  const editablePlayerIds = new Set(players.filter(isPlayerEditable).map((player) => player.id));

  const getPoint = (target: EntityTarget): Point => {
    if (target === 'ball') return positions.ball;
    const player = players.find((candidate) => candidate.id === target);
    return positions.players[target] ?? { x: player?.x ?? 0, y: player?.y ?? 0 };
  };

  const runs: Run[] = [];
  if (ghostFrom) {
    players.forEach((player) => {
      const from = ghostFrom.players[player.id];
      const to = positions.players[player.id];
      if (from && to && Math.hypot(to.x - from.x, to.y - from.y) > MOVE_THRESHOLD) {
        runs.push({ id: `player-${player.id}`, playerId: player.id, from, to, curve: curves[player.id] });
      }
    });
    if (Math.hypot(positions.ball.x - ghostFrom.ball.x, positions.ball.y - ghostFrom.ball.y) > MOVE_THRESHOLD) {
      runs.push({ id: 'ball', playerId: null, from: ghostFrom.ball, to: positions.ball });
    }
  }

  const bendHandles = onCurveChange
    ? runs
        .filter((run): run is Run & { playerId: number } => run.playerId !== null && editablePlayerIds.has(run.playerId))
        .map((run) => ({ run, point: pointOnRun(run.from, run.to, run.curve, 0.5) }))
    : [];

  const getFieldPoint = (clientX: number, clientY: number): Point | null => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD_WIDTH,
      y: ((clientY - rect.top) / rect.height) * FIELD_HEIGHT,
    };
  };

  const findHandle = (fieldPoint: Point) =>
    bendHandles.find(
      (handle) => Math.hypot(handle.point.x - fieldPoint.x, handle.point.y - fieldPoint.y) <= handleGrabRadius
    );

  const findNearestTarget = (fieldPoint: Point): EntityTarget | null => {
    const candidates: EntityTarget[] = [...editablePlayerIds, 'ball'];
    let nearest: EntityTarget | null = null;
    let nearestDistance = grabRadius;
    for (const candidate of candidates) {
      const point = getPoint(candidate);
      const distance = Math.hypot(point.x - fieldPoint.x, point.y - fieldPoint.y);
      if (distance <= nearestDistance) {
        nearest = candidate;
        nearestDistance = distance;
      }
    }
    return nearest;
  };

  const startDrag = (event: React.PointerEvent<HTMLDivElement>, drag: DragState) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = drag;
    if (drag.kind !== 'box') onGestureStart?.();
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!onMove) return;
    const fieldPoint = getFieldPoint(event.clientX, event.clientY);
    if (!fieldPoint) return;
    event.preventDefault();

    const handle = findHandle(fieldPoint);
    if (handle) {
      startDrag(event, { kind: 'curve', playerId: handle.run.playerId });
      return;
    }

    const target = findNearestTarget(fieldPoint);

    if (target === null) {
      startDrag(event, { kind: 'box', origin: fieldPoint });
      setBox({ from: fieldPoint, to: fieldPoint });
      return;
    }

    if (target !== 'ball' && event.shiftKey) {
      const isSelected = selectedIds.includes(target);
      onSelectionChange?.(isSelected ? selectedIds.filter((id) => id !== target) : [...selectedIds, target]);
      return;
    }

    if (target !== 'ball' && selectedIds.includes(target) && selectedIds.length > 1 && onMoveGroup) {
      startDrag(event, { kind: 'group', playerIds: selectedIds, last: fieldPoint });
      setDragging(target);
      return;
    }

    if (target !== 'ball' && !selectedIds.includes(target) && selectedIds.length > 0) {
      onSelectionChange?.([]);
    }
    const entityPoint = getPoint(target);
    startDrag(event, {
      kind: 'entity',
      target,
      offset: { x: entityPoint.x - fieldPoint.x, y: entityPoint.y - fieldPoint.y },
    });
    setDragging(target);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!onMove) return;
    const fieldPoint = getFieldPoint(event.clientX, event.clientY);
    if (!fieldPoint) return;

    const drag = dragRef.current;
    if (!drag) {
      const handle = findHandle(fieldPoint);
      setHoveredHandle(handle ? handle.run.playerId : null);
      const nearest = handle ? null : findNearestTarget(fieldPoint);
      if (nearest !== hovered) setHovered(nearest);
      return;
    }

    if (drag.kind === 'entity') {
      onMove(drag.target, clampToField({ x: fieldPoint.x + drag.offset.x, y: fieldPoint.y + drag.offset.y }));
    } else if (drag.kind === 'group') {
      onMoveGroup?.(drag.playerIds, { x: fieldPoint.x - drag.last.x, y: fieldPoint.y - drag.last.y });
      drag.last = fieldPoint;
    } else if (drag.kind === 'curve') {
      const run = runs.find((candidate) => candidate.playerId === drag.playerId);
      if (!run) return;
      const handlePoint = clampToField(fieldPoint);
      const chordMid = midpoint(run.from, run.to);
      onCurveChange?.(drag.playerId, { x: 2 * handlePoint.x - chordMid.x, y: 2 * handlePoint.y - chordMid.y });
    } else {
      setBox({ from: drag.origin, to: fieldPoint });
    }
  };

  const finishBoxSelection = (from: Point, to: Point) => {
    const left = Math.min(from.x, to.x);
    const right = Math.max(from.x, to.x);
    const top = Math.min(from.y, to.y);
    const bottom = Math.max(from.y, to.y);
    if (right - left < MIN_BOX_SIZE && bottom - top < MIN_BOX_SIZE) {
      onSelectionChange?.([]);
      return;
    }
    const inside = [...editablePlayerIds].filter((id) => {
      const point = getPoint(id);
      return point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;
    });
    onSelectionChange?.(inside);
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    setDragging(null);

    if (drag.kind === 'box') {
      if (box) finishBoxSelection(box.from, box.to);
      setBox(null);
      return;
    }
    onGestureEnd?.(drag.kind === 'entity' ? drag.target : null, grabRadius);
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const fieldPoint = getFieldPoint(event.clientX, event.clientY);
    const handle = fieldPoint ? findHandle(fieldPoint) : undefined;
    if (handle && handle.run.curve) onStraightenRun?.(handle.run.playerId);
  };

  const ringTarget = dragging ?? hovered;
  const ringSize = ringTarget === 'ball' ? ballSize + 16 : playerSize + 12;
  const ringPoint = ringTarget !== null ? getPoint(ringTarget) : null;
  const cursor =
    dragging !== null ? 'grabbing' : hovered !== null || hoveredHandle !== null ? 'grab' : 'crosshair';

  return (
    <div
      ref={containerRef}
      className="relative bg-neutral-100 rounded-lg overflow-hidden shadow-lg w-full"
      style={{ maxWidth: '1200px', aspectRatio: `${FIELD_WIDTH} / ${FIELD_HEIGHT}` }}
    >
      <Field isMobile={size.width < 768} />

      {(runs.length > 0 || box) && (
        <svg
          className="absolute inset-0 pointer-events-none"
          width="100%"
          height="100%"
          viewBox={`0 0 ${FIELD_WIDTH} ${FIELD_HEIGHT}`}
          preserveAspectRatio="none"
          style={{ zIndex: 5 }}
        >
          {runs.map((run) => (
            <g key={run.id}>
              <path d={runPath(run)} fill="none" stroke="white" strokeWidth={3} strokeDasharray="8 6" opacity={0.85} />
              <circle cx={run.from.x} cy={run.from.y} r={14} fill="white" opacity={0.35} />
              <circle cx={run.to.x} cy={run.to.y} r={30} fill="none" stroke="#FACC15" strokeWidth={3} />
            </g>
          ))}
          {box && (
            <rect
              x={Math.min(box.from.x, box.to.x)}
              y={Math.min(box.from.y, box.to.y)}
              width={Math.abs(box.to.x - box.from.x)}
              height={Math.abs(box.to.y - box.from.y)}
              fill="rgba(59,130,246,0.15)"
              stroke="#3B82F6"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
        </svg>
      )}

      {players.map((player) => (
        <div key={player.id} style={{ opacity: onMove && !isPlayerEditable(player) ? DIMMED_OPACITY : 1 }}>
          <AnimatedPlayer
            player={player}
            position={positions.players[player.id] ?? { x: player.x, y: player.y }}
            referenceWidth={FIELD_WIDTH}
            referenceHeight={FIELD_HEIGHT}
            containerWidth={size.width}
            containerHeight={size.height}
            playerSize={playerSize}
            isPlaying={isPlaying}
          />
        </div>
      ))}

      <AnimatedBall
        position={positions.ball}
        referenceWidth={FIELD_WIDTH}
        referenceHeight={FIELD_HEIGHT}
        containerWidth={size.width}
        containerHeight={size.height}
        ballSize={ballSize}
        isPlaying={isPlaying}
      />

      {bendHandles.length > 0 && (
        <svg
          className="absolute inset-0 pointer-events-none"
          width="100%"
          height="100%"
          viewBox={`0 0 ${FIELD_WIDTH} ${FIELD_HEIGHT}`}
          preserveAspectRatio="none"
          style={{ zIndex: 22 }}
        >
          {bendHandles.map(({ run, point }) => (
            <circle
              key={run.id}
              cx={point.x}
              cy={point.y}
              r={hoveredHandle === run.playerId ? HANDLE_RADIUS + 3 : HANDLE_RADIUS}
              fill={run.curve ? '#FACC15' : 'white'}
              stroke="#1F2937"
              strokeWidth={2}
            />
          ))}
        </svg>
      )}

      {onMove &&
        selectedIds.map((id) => {
          const point = getPoint(id);
          return (
            <div
              key={`selected-${id}`}
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: toPixelX(point.x),
                top: toPixelY(point.y),
                width: playerSize + 12,
                height: playerSize + 12,
                transform: 'translate(-50%, -50%)',
                borderRadius: '9999px',
                border: '3px solid #3B82F6',
                zIndex: 24,
              }}
            />
          );
        })}

      {onMove && ringPoint && (
        <div
          className="pointer-events-none"
          style={{
            position: 'absolute',
            left: toPixelX(ringPoint.x),
            top: toPixelY(ringPoint.y),
            width: ringSize,
            height: ringSize,
            transform: 'translate(-50%, -50%)',
            borderRadius: '9999px',
            border: `3px solid ${dragging !== null ? '#FACC15' : 'white'}`,
            boxShadow: '0 0 0 2px rgba(0,0,0,0.25)',
            zIndex: 25,
          }}
        />
      )}

      {onMove && (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onDoubleClick={handleDoubleClick}
          onPointerLeave={() => {
            setHovered(null);
            setHoveredHandle(null);
          }}
          style={{ position: 'absolute', inset: 0, zIndex: 30, touchAction: 'none', cursor }}
        />
      )}
    </div>
  );
};
