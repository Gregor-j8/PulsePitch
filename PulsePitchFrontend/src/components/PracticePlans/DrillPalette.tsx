import { PointerEventHandler, useMemo, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { Clock, Eye, Plus, Search, Video } from "lucide-react";
import { Input, Select, SkeletonRows } from "../ui";
import { DrillDTO } from "../../types/drills";
import { useDrillCategories, useDrills } from "../../hooks/useDrills";

export const PALETTE_ID_PREFIX = "palette-drill-";

export interface PaletteDragData {
  source: "palette";
  drill: DrillDTO;
}

interface DrillPaletteProps {
  teamId: number;
  onAdd: (drill: DrillDTO) => void;
  onView: (drill: DrillDTO) => void;
}

interface PaletteDrillProps {
  drill: DrillDTO;
  onAdd: (drill: DrillDTO) => void;
  onView: (drill: DrillDTO) => void;
}

export const DrillCardContent = ({ drill }: { drill: DrillDTO }) => (
  <div className="min-w-0">
    <p className="truncate text-sm font-medium text-neutral-900">{drill.title}</p>
    <p className="mt-0.5 flex items-center gap-2 text-xs text-neutral-500">
      <span>{drill.category}</span>
      <span className="flex items-center gap-1">
        <Clock className="h-3 w-3" />
        {drill.durationMinutes} min
      </span>
      {drill.videoUrl && (
        <span className="flex items-center gap-1" title="Has a video">
          <Video className="h-3 w-3" />
          <span className="sr-only">Has a video</span>
        </span>
      )}
      {!drill.isStarter && <span className="text-accent-700">Team</span>}
    </p>
  </div>
);

const PaletteDrill = ({ drill, onAdd, onView }: PaletteDrillProps) => {
  const dragData: PaletteDragData = { source: "palette", drill };
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `${PALETTE_ID_PREFIX}${drill.id}`, data: dragData });

  return (
    <li
      ref={setNodeRef}
      onPointerDown={listeners?.onPointerDown as PointerEventHandler<HTMLLIElement> | undefined}
      className={`flex cursor-grab items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-surface px-3 py-2 touch-none ${
        isDragging ? "opacity-40" : "hover:border-primary-300"
      }`}
    >
      <DrillCardContent drill={drill} />
      <div className="flex flex-shrink-0 items-center">
        <button
          type="button"
          onClick={() => onView(drill)}
          className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500"
          aria-label={`View ${drill.title}`}
          title="View drill details and video"
        >
          <Eye className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onAdd(drill)}
          className="rounded-md p-1.5 text-primary-700 hover:bg-primary-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          aria-label={`Add ${drill.title} to the plan`}
          title="Add to the end of the plan"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
};

export const DrillPalette = ({ teamId, onAdd, onView }: DrillPaletteProps) => {
  const { data: drills = [], isLoading, isError } = useDrills({ teamId });
  const { data: categories = [] } = useDrillCategories();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");

  const visibleDrills = useMemo(() => {
    const term = search.trim().toLowerCase();
    return drills.filter(
      (drill) =>
        (!category || drill.category === category) &&
        (!term || drill.title.toLowerCase().includes(term) || drill.description.toLowerCase().includes(term)),
    );
  }, [drills, category, search]);

  const categoryOptions = [{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))];

  return (
    <section aria-label="Drill library" className="flex flex-col gap-3">
      <div className="relative">
        <Input placeholder="Search drills" aria-label="Search drills" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-neutral-400" />
      </div>
      <Select
        aria-label="Filter by category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        options={categoryOptions}
      />
      <p className="text-xs text-neutral-500">Drag a drill into the timeline, or press + to add it at the end. Press the eye to see details and video.</p>

      {isLoading && <SkeletonRows count={5} label="Loading drills" />}
      {isError && <p className="text-sm text-danger-600">Couldn't load drills.</p>}
      {!isLoading && !isError && visibleDrills.length === 0 && (
        <p className="text-sm text-neutral-500">No drills match.</p>
      )}

      <ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-1">
        {visibleDrills.map((drill) => (
          <PaletteDrill key={drill.id} drill={drill} onAdd={onAdd} onView={onView} />
        ))}
      </ul>
    </section>
  );
};
