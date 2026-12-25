import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button, Input, Select, Textarea } from "../ui";
import { DrillDTO } from "../../types/drills";
import { DraftBlock, MAX_BLOCK_MINUTES, blockTitle, totalMinutes } from "./planDraft";
import { BlockGroupsEditor } from "./BlockGroupsEditor";
import { PlanRoster } from "./usePlanRoster";

export const TIMELINE_ID = "plan-timeline";

export interface TimelineDragData {
  source: "timeline";
}

export interface FormationOption {
  id: number;
  name: string;
}

interface BlockContext {
  formations: FormationOption[];
  roster: PlanRoster;
  onViewDrill: (drill: DrillDTO) => void;
}

interface PlanTimelineProps {
  blocks: DraftBlock[];
  plannedMinutes: number;
  onChangeBlock: (key: string, changes: Partial<DraftBlock>) => void;
  onRemoveBlock: (key: string) => void;
  onMoveBlock: (key: string, direction: -1 | 1) => void;
  onAddCustomBlock: () => void;
  context: BlockContext;
}

const formatClock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

export const RunningTotal = ({ total, planned }: { total: number; planned: number }) => {
  const difference = total - planned;
  const barColor = difference > 0 ? "bg-danger-500" : difference === 0 ? "bg-success-500" : "bg-primary-500";
  const status =
    difference > 0 ? `${difference} min over` : difference === 0 ? "Right on time" : `${-difference} min left`;
  const fillPercent = planned > 0 ? Math.min(100, (total / planned) * 100) : 0;

  return (
    <div aria-live="polite">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold text-neutral-900">
          {total} of {planned} min
        </span>
        <span className={difference > 0 ? "font-medium text-danger-600" : "text-neutral-500"}>{status}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-200">
        <div className={`h-full ${barColor} transition-all`} style={{ width: `${fillPercent}%` }} />
      </div>
    </div>
  );
};

interface TimelineBlockProps {
  block: DraftBlock;
  index: number;
  count: number;
  startMinute: number;
  onChange: (changes: Partial<DraftBlock>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  context: BlockContext;
}

const describeExtras = (block: DraftBlock) =>
  [
    block.drill?.category,
    block.formationName,
    block.groups.length > 0 ? `${block.groups.length} ${block.groups.length === 1 ? "group" : "groups"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

const TimelineBlock = ({ block, index, count, startMinute, onChange, onRemove, onMove, context }: TimelineBlockProps) => {
  const dragData: TimelineDragData = { source: "timeline" };
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver, active } = useSortable({
    id: block.key,
    data: dragData,
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const showInsertMarker = isOver && active?.data.current?.source === "palette";
  const title = blockTitle(block);
  const endMinute = startMinute + (Number.isFinite(block.minutes) ? block.minutes : 0);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-lg border bg-surface ${isDragging ? "z-10 border-primary-400 shadow-lg" : "border-neutral-200"} ${
        showInsertMarker ? "border-t-4 border-t-primary-500" : ""
      }`}
    >
      <div className="flex items-center gap-2 px-2 py-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded p-1 text-neutral-400 hover:text-neutral-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
          aria-label={`Reorder ${title}. Press space to pick up, arrow keys to move, space to drop.`}
        >
          <GripVertical className="h-5 w-5" />
        </button>

        <span className="w-20 flex-shrink-0 text-xs tabular-nums text-neutral-500">
          {formatClock(startMinute)}–{formatClock(endMinute)}
        </span>

        <div className="min-w-0 flex-1">
          {block.drill ? (
            <button
              type="button"
              onClick={() => block.drill && context.onViewDrill(block.drill)}
              className="block max-w-full truncate rounded text-left text-sm font-medium text-neutral-900 hover:text-primary-700 hover:underline focus:outline-none focus:ring-2 focus:ring-primary-500"
              title="View drill details and video"
            >
              {title}
            </button>
          ) : (
            <Input
              aria-label={`Title of block ${index + 1}`}
              value={block.customTitle}
              maxLength={120}
              onChange={(e) => onChange({ customTitle: e.target.value })}
              className="!py-1 text-sm"
            />
          )}
          {describeExtras(block) && <p className="truncate text-xs text-neutral-500">{describeExtras(block)}</p>}
        </div>

        <div className="w-20 flex-shrink-0">
          <Input
            type="number"
            min={1}
            max={MAX_BLOCK_MINUTES}
            aria-label={`Minutes for ${title}`}
            value={Number.isFinite(block.minutes) ? block.minutes : ""}
            onChange={(e) => onChange({ minutes: e.target.valueAsNumber })}
            className="!px-2 !py-1 text-sm"
          />
        </div>

        <div className="flex flex-shrink-0 items-center">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            className="rounded p-1 text-neutral-500 hover:text-neutral-800 disabled:opacity-30"
            aria-label={`Move ${title} up`}
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === count - 1}
            className="rounded p-1 text-neutral-500 hover:text-neutral-800 disabled:opacity-30"
            aria-label={`Move ${title} down`}
          >
            <ChevronDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((open) => !open)}
            className="rounded px-2 py-1 text-xs font-medium text-primary-700 hover:bg-primary-50"
            aria-expanded={isExpanded}
          >
            {isExpanded ? "Done" : "Details"}
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="rounded p-1 text-neutral-400 hover:text-danger-600"
            aria-label={`Remove ${title}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-3 border-t border-neutral-100 px-4 py-3">
          {block.drill?.coachingPoints && (
            <p className="text-xs text-neutral-600">
              <span className="font-semibold">Coaching points: </span>
              {block.drill.coachingPoints}
            </p>
          )}
          <Textarea
            label="Notes for this block"
            rows={3}
            value={block.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
          />
          <Select
            label="Formation"
            value={block.formationId ?? ""}
            onChange={(e) => {
              const formation = context.formations.find((option) => option.id === Number(e.target.value));
              onChange({ formationId: formation?.id ?? null, formationName: formation?.name ?? null });
            }}
            options={[
              { value: "", label: context.formations.length === 0 ? "No saved formations for this team" : "No formation" },
              ...context.formations.map((formation) => ({ value: formation.id, label: formation.name })),
              ...(block.formationId !== null && !context.formations.some((formation) => formation.id === block.formationId)
                ? [{ value: block.formationId, label: block.formationName ?? "Current formation" }]
                : []),
            ]}
          />
          <BlockGroupsEditor groups={block.groups} roster={context.roster} blockLabel={title} onChange={(groups) => onChange({ groups })} />
        </div>
      )}
    </li>
  );
};

export const PlanTimeline = ({
  blocks,
  plannedMinutes,
  onChangeBlock,
  onRemoveBlock,
  onMoveBlock,
  onAddCustomBlock,
  context,
}: PlanTimelineProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: TIMELINE_ID });

  return (
    <section aria-label="Practice timeline" className="flex flex-col gap-3">
      <RunningTotal total={totalMinutes(blocks)} planned={plannedMinutes} />

      <div
        ref={setNodeRef}
        className={`min-h-[12rem] rounded-xl border-2 border-dashed p-2 transition-colors ${
          isOver ? "border-primary-400 bg-primary-50/50" : "border-neutral-200"
        }`}
      >
        {blocks.length === 0 ? (
          <p className="flex h-44 items-center justify-center text-center text-sm text-neutral-500">
            Drag drills here to build the practice.
          </p>
        ) : (
          <SortableContext items={blocks.map((block) => block.key)} strategy={verticalListSortingStrategy}>
            <ol className="flex flex-col gap-2">
              {blocks.map((block, index) => (
                <TimelineBlock
                  key={block.key}
                  block={block}
                  index={index}
                  count={blocks.length}
                  startMinute={totalMinutes(blocks.slice(0, index))}
                  onChange={(changes) => onChangeBlock(block.key, changes)}
                  onRemove={() => onRemoveBlock(block.key)}
                  onMove={(direction) => onMoveBlock(block.key, direction)}
                  context={context}
                />
              ))}
            </ol>
          </SortableContext>
        )}
      </div>

      <Button type="button" variant="ghost" size="sm" onClick={onAddCustomBlock} className="self-start">
        <Plus className="mr-1 h-4 w-4" />
        Add custom block (water break, talk, scrimmage…)
      </Button>
    </section>
  );
};
