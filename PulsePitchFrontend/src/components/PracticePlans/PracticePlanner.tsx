import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { isAxiosError } from "axios";
import {
  Announcements,
  CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  UniqueIdentifier,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { ArrowLeft, CalendarPlus, ClipboardList, Copy, Save, Trash2 } from "lucide-react";
import { Button, Card, ConfirmDialog, Input, PageHeader, SkeletonRows, Textarea } from "../ui";
import { DrillDTO } from "../../types/drills";
import { PracticePlanDTO, SchedulePracticePlanDTO } from "../../types/practicePlans";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import {
  useCopyPracticePlan,
  useCreatePracticePlan,
  useDeletePracticePlan,
  usePracticePlan,
  useSchedulePracticePlan,
  useUpdatePracticePlan,
} from "../../hooks/usePracticePlans";
import { useFetchLatestDrills } from "../../hooks/useDrills";
import { useGetFormationsByTeamId } from "../../hooks/useFormation";
import { useWarnBeforeLeaving } from "../../hooks/useWarnBeforeLeaving";
import { getApiErrorMessage } from "../../utils/apiError";
import { DrillDetailModal } from "../Drills/DrillDetailModal";
import { DrillCardContent, DrillPalette, PaletteDragData } from "./DrillPalette";
import { FormationOption, PlanTimeline, TIMELINE_ID } from "./PlanTimeline";
import { usePlanRoster } from "./usePlanRoster";
import { SchedulePlanModal } from "./SchedulePlanModal";
import { PlanReadOnlyView } from "./PlanReadOnlyView";
import {
  DraftBlock,
  MAX_PLANNED_MINUTES,
  PlanDraft,
  blockFromDrill,
  blockTitle,
  customBlock,
  draftFromPlan,
  emptyDraft,
  toSaveDTO,
  validateDraft,
  withDeletedDrillsAsCustomBlocks,
  withoutFormerMembers,
} from "./planDraft";
import { formatPlanStatus } from "./planStatus";

const isPaletteDrag = (data: unknown): data is PaletteDragData =>
  typeof data === "object" && data !== null && (data as PaletteDragData).source === "palette";

const collisionDetection: CollisionDetection = (args) => {
  if (isPaletteDrag(args.active.data.current)) {
    const hits = pointerWithin(args);
    const blockHit = hits.find((hit) => hit.id !== TIMELINE_ID);
    return blockHit ? [blockHit] : hits;
  }
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter((container) => container.id !== TIMELINE_ID),
  });
};

export const PracticePlanner = () => {
  const { planId } = useParams<{ planId: string }>();
  const [searchParams] = useSearchParams();
  const { teamId, isStaff } = useCurrentTeam();
  const numericPlanId = planId === undefined ? undefined : Number(planId);
  const { data: plan, isLoading, isError } = usePracticePlan(numericPlanId);
  const plansPath = `/teams/${teamId}/practices`;

  if (numericPlanId === undefined) {
    if (!isStaff) return <Navigate to={plansPath} replace />;
    return <PlanEditor key="new" teamId={teamId} plansPath={plansPath} startAsTemplate={searchParams.get("template") === "1"} />;
  }

  if (isLoading) return <SkeletonRows count={6} label="Loading practice plan" />;
  if (isError || !plan || plan.teamId !== teamId) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center">
        <p className="text-neutral-700">This practice plan doesn't exist or you can't see it.</p>
        <Link to={plansPath} className="mt-3 inline-block font-medium text-primary-700">
          Back to practice plans
        </Link>
      </div>
    );
  }

  if (!isStaff) return <PlanReadOnlyView plan={plan} plansPath={plansPath} />;
  return <PlanEditor key={plan.id} teamId={teamId} plansPath={plansPath} plan={plan} startAsTemplate={false} />;
};

interface PlanEditorProps {
  teamId: number;
  plansPath: string;
  plan?: PracticePlanDTO;
  startAsTemplate: boolean;
}

const PlanEditor = ({ teamId, plansPath, plan, startAsTemplate }: PlanEditorProps) => {
  const navigate = useNavigate();
  const createPlan = useCreatePracticePlan();
  const updatePlan = useUpdatePracticePlan();
  const copyPlan = useCopyPracticePlan();
  const schedulePlan = useSchedulePracticePlan();
  const deletePlan = useDeletePracticePlan(teamId);

  const [draft, setDraft] = useState<PlanDraft>(() => (plan ? draftFromPlan(plan) : emptyDraft()));
  const [savedSnapshot, setSavedSnapshot] = useState(() => (plan ? JSON.stringify(toSaveDTO(draftFromPlan(plan))) : ""));
  const [draggedDrill, setDraggedDrill] = useState<DrillDTO | null>(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [viewedDrill, setViewedDrill] = useState<DrillDTO | null>(null);
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(plan?.updatedAt ?? null);
  const [hasConflict, setHasConflict] = useState(false);
  const { refetch: refetchPlan } = usePracticePlan(plan?.id);
  const { data: teamFormations } = useGetFormationsByTeamId(teamId);
  const roster = usePlanRoster(teamId);
  const fetchLatestDrills = useFetchLatestDrills({ teamId });
  const formations = useMemo<FormationOption[]>(
    () => (teamFormations ?? []).map((formation) => ({ id: formation.id, name: formation.name })),
    [teamFormations],
  );

  const isNew = plan === undefined;
  const isTemplate = plan?.isTemplate ?? startAsTemplate;
  const isDirty = isNew || JSON.stringify(toSaveDTO(draft)) !== savedSnapshot;
  const problems = useMemo(() => validateDraft(draft), [draft]);
  const isBusy = createPlan.isPending || updatePlan.isPending || copyPlan.isPending || schedulePlan.isPending;

  useWarnBeforeLeaving(isDirty && !isBusy, "This practice plan has unsaved changes. Leave without saving?");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const updateDraft = (changes: Partial<PlanDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const setBlocks = (change: (blocks: DraftBlock[]) => DraftBlock[]) =>
    setDraft((current) => ({ ...current, blocks: change(current.blocks) }));

  const changeBlock = (key: string, changes: Partial<DraftBlock>) =>
    setBlocks((blocks) => blocks.map((block) => (block.key === key ? { ...block, ...changes } : block)));
  const removeBlock = (key: string) => setBlocks((blocks) => blocks.filter((block) => block.key !== key));
  const moveBlock = (key: string, direction: -1 | 1) =>
    setBlocks((blocks) => {
      const from = blocks.findIndex((block) => block.key === key);
      const to = from + direction;
      return to < 0 || to >= blocks.length ? blocks : arrayMove(blocks, from, to);
    });
  const appendDrill = (drill: DrillDTO) => setBlocks((blocks) => [...blocks, blockFromDrill(drill)]);

  const describeDraggable = (id: UniqueIdentifier, data: unknown) =>
    isPaletteDrag(data)
      ? data.drill.title
      : blockTitle(draft.blocks.find((block) => block.key === id) ?? { drill: null, customTitle: "" });
  const describePosition = (id: UniqueIdentifier) => {
    const index = draft.blocks.findIndex((block) => block.key === id);
    return index === -1 ? "the end of the timeline" : `position ${index + 1} of ${draft.blocks.length}`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${describeDraggable(active.id, active.data.current)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${describeDraggable(active.id, active.data.current)} is over ${describePosition(over.id)}.`
        : `${describeDraggable(active.id, active.data.current)} is not over the timeline.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${describeDraggable(active.id, active.data.current)} at ${describePosition(over.id)}.`
        : `${describeDraggable(active.id, active.data.current)} was dropped outside the timeline.`,
    onDragCancel: ({ active }) => `Stopped moving ${describeDraggable(active.id, active.data.current)}.`,
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    const data = active.data.current;
    setDraggedDrill(isPaletteDrag(data) ? data.drill : null);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedDrill(null);
    if (!over) return;
    const data = active.data.current;

    if (isPaletteDrag(data)) {
      setBlocks((blocks) => {
        const overIndex = blocks.findIndex((block) => block.key === over.id);
        const insertAt = overIndex === -1 ? blocks.length : overIndex;
        return [...blocks.slice(0, insertAt), blockFromDrill(data.drill), ...blocks.slice(insertAt)];
      });
      return;
    }

    if (active.id === over.id) return;
    setBlocks((blocks) => {
      const from = blocks.findIndex((block) => block.key === active.id);
      const to = blocks.findIndex((block) => block.key === over.id);
      return from === -1 || to === -1 ? blocks : arrayMove(blocks, from, to);
    });
  };

  const showError = (error: unknown, fallback: string) => toast.error(getApiErrorMessage(error, fallback));

  const saveDraft = async ({ overwrite = false, asTemplate = isTemplate } = {}): Promise<PracticePlanDTO | null> => {
    if (problems.length > 0) {
      toast.error(problems[0]);
      return null;
    }
    const { draft: cleanedDraft, removedCount } = roster.isLoaded
      ? withoutFormerMembers(draft, roster.isActiveMember)
      : { draft, removedCount: 0 };
    const body = toSaveDTO(cleanedDraft);
    try {
      const saved = plan
        ? await updatePlan.mutateAsync({ id: plan.id, plan: { ...body, expectedUpdatedAt: overwrite ? null : baseUpdatedAt } })
        : await createPlan.mutateAsync({ ...body, teamId, isTemplate: asTemplate });
      if (removedCount > 0) {
        setDraft((current) => withoutFormerMembers(current, roster.isActiveMember).draft);
        toast.info(`Took ${removedCount} ${removedCount === 1 ? "player who has" : "players who have"} left the team out of this plan's groups.`);
      }
      setSavedSnapshot(JSON.stringify(body));
      setBaseUpdatedAt(saved.updatedAt);
      setHasConflict(false);
      return saved;
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 409) {
        setHasConflict(true);
        return null;
      }
      if (isAxiosError(error) && error.response?.status === 400 && (await convertDeletedDrills())) return null;
      showError(error, "Couldn't save the plan.");
      return null;
    }
  };

  // The drill list is cached, so a drill deleted in another tab or by another coach only shows up as a 400 on save.
  const convertDeletedDrills = async () => {
    try {
      const existingDrillIds = new Set((await fetchLatestDrills()).map((drill) => drill.id));
      const { draft: converted, convertedCount } = withDeletedDrillsAsCustomBlocks(draft, existingDrillIds);
      if (convertedCount === 0) return false;
      setDraft(converted);
      toast.warning(
        `${convertedCount === 1 ? "A drill in this plan was" : `${convertedCount} drills in this plan were`} deleted, so ${convertedCount === 1 ? "it's a custom block" : "they're custom blocks"} now. Save again to keep the plan.`,
      );
      return true;
    } catch {
      return false;
    }
  };

  const loadLatestVersion = async () => {
    const { data: latest } = await refetchPlan();
    if (!latest) {
      toast.error("Couldn't load the latest version.");
      return;
    }
    const latestDraft = draftFromPlan(latest);
    setDraft(latestDraft);
    setSavedSnapshot(JSON.stringify(toSaveDTO(latestDraft)));
    setBaseUpdatedAt(latest.updatedAt);
    setHasConflict(false);
  };

  const overwriteWithMine = async () => {
    const saved = await saveDraft({ overwrite: true });
    if (saved) toast.success("Your version was saved");
  };

  const handleSave = async () => {
    const saved = await saveDraft();
    if (!saved) return;
    toast.success(isTemplate ? "Template saved" : "Plan saved");
    if (isNew) navigate(`${plansPath}/${saved.id}`, { replace: true });
  };

  const handleCopy = async (asTemplate: boolean) => {
    if (isNew && asTemplate) {
      const template = await saveDraft({ asTemplate: true });
      if (!template) return;
      toast.success("Saved as a template");
      navigate(`${plansPath}/${template.id}`, { replace: true });
      return;
    }
    const saved = isDirty ? await saveDraft() : plan;
    if (!saved) return;
    try {
      const copy = await copyPlan.mutateAsync({ id: saved.id, copy: { asTemplate } });
      toast.success(asTemplate ? "Saved as a template" : "New plan created from the template");
      navigate(`${plansPath}/${copy.id}`);
    } catch (error) {
      showError(error, "Couldn't copy the plan.");
    }
  };

  const handleSchedule = async (schedule: SchedulePracticePlanDTO) => {
    const saved = isDirty ? await saveDraft() : plan;
    if (!saved) return;
    try {
      const scheduled = await schedulePlan.mutateAsync({ id: saved.id, schedule });
      setIsScheduleOpen(false);
      toast.success("Practice added to the team calendar");
      navigate(`${plansPath}/${scheduled.id}`);
    } catch (error) {
      showError(error, "Couldn't schedule the practice.");
    }
  };

  const handleDelete = () => {
    if (!plan) return;
    deletePlan.mutate(plan.id, {
      onSuccess: () => {
        toast.success("Plan deleted");
        navigate(plansPath, { replace: true });
      },
      onError: (error) => showError(error, "Couldn't delete the plan."),
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <PageHeader
        title={draft.title.trim() || "Untitled plan"}
        eyebrow={isTemplate ? "Template" : plan ? formatPlanStatus(plan) : "New plan"}
        icon={ClipboardList}
        actions={
          <>
            <Link to={plansPath} className="inline-flex items-center px-2 text-sm font-medium text-neutral-600 hover:text-neutral-900">
              <ArrowLeft className="mr-1 h-4 w-4" />
              All plans
            </Link>
            {isTemplate && plan && (
              <Button variant="outline" size="sm" onClick={() => handleCopy(false)} disabled={isBusy}>
                <Copy className="mr-1 h-4 w-4" />
                Use template
              </Button>
            )}
            {!isTemplate && (
              <Button variant="outline" size="sm" onClick={() => handleCopy(true)} disabled={isBusy}>
                <Copy className="mr-1 h-4 w-4" />
                Save as template
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setIsScheduleOpen(true)} disabled={isBusy}>
              <CalendarPlus className="mr-1 h-4 w-4" />
              Schedule
            </Button>
            <Button size="sm" onClick={handleSave} loading={createPlan.isPending || updatePlan.isPending} disabled={!isDirty || isBusy}>
              <Save className="mr-1 h-4 w-4" />
              {isDirty ? "Save" : "Saved"}
            </Button>
            {plan && (
              <button
                type="button"
                onClick={() => setIsDeleteOpen(true)}
                className="rounded-lg p-2 text-neutral-400 hover:bg-danger-50 hover:text-danger-600"
                aria-label="Delete plan"
                title="Delete plan"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            )}
          </>
        }
      />

      {hasConflict && (
        <div role="alert" className="mb-4 flex flex-col gap-3 rounded-lg border border-warning-300 bg-warning-50 px-4 py-3 text-sm text-warning-900 sm:flex-row sm:items-center sm:justify-between">
          <p>Someone else saved this plan after you opened it. Your changes haven't been saved.</p>
          <div className="flex flex-shrink-0 gap-2">
            <Button variant="outline" size="sm" onClick={loadLatestVersion} disabled={isBusy}>
              Load their version
            </Button>
            <Button variant="danger" size="sm" onClick={overwriteWithMine} disabled={isBusy}>
              Replace with mine
            </Button>
          </div>
        </div>
      )}

      {plan?.teamEventId && (
        <p className="mb-4 rounded-lg bg-primary-50 px-4 py-2 text-sm text-primary-800">
          This is the plan for a scheduled practice. Players on the team can see it. Edits here change only this practice.
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{ announcements }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDraggedDrill(null)}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_1fr]">
          <Card className="h-fit p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Drill library</h2>
            <DrillPalette teamId={teamId} onAdd={appendDrill} onView={setViewedDrill} />
          </Card>

          <div className="flex flex-col gap-6">
            <Card className="grid grid-cols-1 gap-4 p-4 md:grid-cols-[1fr_1fr_8rem]">
              <Input label="Title" required maxLength={120} value={draft.title} onChange={(e) => updateDraft({ title: e.target.value })} />
              <Input
                label="Focus / theme"
                placeholder="e.g. Pressing from the front"
                maxLength={120}
                value={draft.focus}
                onChange={(e) => updateDraft({ focus: e.target.value })}
              />
              <Input
                label="Planned min"
                type="number"
                min={1}
                max={MAX_PLANNED_MINUTES}
                value={Number.isFinite(draft.plannedMinutes) ? draft.plannedMinutes : ""}
                onChange={(e) => updateDraft({ plannedMinutes: e.target.valueAsNumber })}
              />
              <div className="md:col-span-3">
                <Textarea label="Notes" rows={2} value={draft.notes} onChange={(e) => updateDraft({ notes: e.target.value })} />
              </div>
            </Card>

            <PlanTimeline
              blocks={draft.blocks}
              plannedMinutes={Number.isFinite(draft.plannedMinutes) ? draft.plannedMinutes : 0}
              onChangeBlock={changeBlock}
              onRemoveBlock={removeBlock}
              onMoveBlock={moveBlock}
              onAddCustomBlock={() => setBlocks((blocks) => [...blocks, customBlock()])}
              context={{ formations, roster, onViewDrill: setViewedDrill }}
            />

            {problems.length > 0 && (
              <ul className="list-inside list-disc text-sm text-danger-600" aria-live="polite">
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {draggedDrill && (
            <div className="w-72 rounded-lg border border-primary-400 bg-surface px-3 py-2 shadow-xl">
              <DrillCardContent drill={draggedDrill} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {viewedDrill && <DrillDetailModal drill={viewedDrill} onClose={() => setViewedDrill(null)} />}

      {isScheduleOpen && (
        <SchedulePlanModal
          plannedMinutes={Number.isFinite(draft.plannedMinutes) ? draft.plannedMinutes : 0}
          isSubmitting={isBusy}
          onSchedule={handleSchedule}
          onClose={() => setIsScheduleOpen(false)}
        />
      )}

      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete this plan?"
        message={
          plan?.teamEventId
            ? "The practice stays on the calendar, but its plan will be gone."
            : "This can't be undone."
        }
        confirmText="Delete"
        isLoading={deletePlan.isPending}
      />
    </div>
  );
};
