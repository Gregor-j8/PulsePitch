import { DrillDTO } from "../../types/drills";
import { PracticePlanDTO, PracticePlanGroupDTO, SavePracticePlanDTO } from "../../types/practicePlans";

export const DEFAULT_PLANNED_MINUTES = 90;
export const DEFAULT_CUSTOM_BLOCK_MINUTES = 5;
export const MAX_PLANNED_MINUTES = 600;
export const MAX_BLOCK_MINUTES = 180;
export const MAX_BLOCKS = 50;
export const MAX_GROUPS_PER_BLOCK = 10;
export const MAX_GROUP_NAME_LENGTH = 40;

export interface DraftBlock {
  key: string;
  minutes: number;
  notes: string;
  drill: DrillDTO | null;
  customTitle: string;
  formationId: number | null;
  formationName: string | null;
  groups: PracticePlanGroupDTO[];
}

export interface PlanDraft {
  title: string;
  focus: string;
  notes: string;
  plannedMinutes: number;
  blocks: DraftBlock[];
}

let blockKeyCounter = 0;
const newBlockKey = () => `block-${++blockKeyCounter}`;

export const emptyDraft = (): PlanDraft => ({
  title: "New practice",
  focus: "",
  notes: "",
  plannedMinutes: DEFAULT_PLANNED_MINUTES,
  blocks: [],
});

export const draftFromPlan = (plan: PracticePlanDTO): PlanDraft => ({
  title: plan.title,
  focus: plan.focus,
  notes: plan.notes,
  plannedMinutes: plan.plannedMinutes,
  blocks: plan.items.map((item) => ({
    key: newBlockKey(),
    minutes: item.minutes,
    notes: item.notes,
    drill: item.drill,
    customTitle: item.customTitle ?? "",
    formationId: item.formationId,
    formationName: item.formationName,
    groups: item.groups,
  })),
});

export const blockFromDrill = (drill: DrillDTO): DraftBlock => ({
  key: newBlockKey(),
  minutes: Math.min(Math.max(drill.durationMinutes, 1), MAX_BLOCK_MINUTES),
  notes: "",
  drill,
  customTitle: "",
  formationId: null,
  formationName: null,
  groups: [],
});

export const customBlock = (): DraftBlock => ({
  key: newBlockKey(),
  minutes: DEFAULT_CUSTOM_BLOCK_MINUTES,
  notes: "",
  drill: null,
  customTitle: "Custom block",
  formationId: null,
  formationName: null,
  groups: [],
});

export const blockTitle = (block: Pick<DraftBlock, "drill" | "customTitle">) =>
  block.drill ? block.drill.title : block.customTitle || "Untitled block";

export const totalMinutes = (blocks: Pick<DraftBlock, "minutes">[]) =>
  blocks.reduce((sum, block) => sum + (Number.isFinite(block.minutes) ? block.minutes : 0), 0);

export const toSaveDTO = (draft: PlanDraft): SavePracticePlanDTO => ({
  title: draft.title.trim(),
  focus: draft.focus.trim(),
  notes: draft.notes,
  plannedMinutes: draft.plannedMinutes,
  items: draft.blocks.map((block) => ({
    minutes: block.minutes,
    notes: block.notes,
    drillId: block.drill?.id ?? null,
    customTitle: block.drill ? null : block.customTitle.trim(),
    formationId: block.formationId,
    groups: block.groups.map((group) => ({ name: group.name.trim(), playerIds: group.playerIds })),
  })),
});

export const withoutFormerMembers = (draft: PlanDraft, isActiveMember: (playerId: number) => boolean) => {
  let removedCount = 0;
  const blocks = draft.blocks.map((block) => ({
    ...block,
    groups: block.groups.map((group) => {
      const playerIds = group.playerIds.filter(isActiveMember);
      removedCount += group.playerIds.length - playerIds.length;
      return playerIds.length === group.playerIds.length ? group : { ...group, playerIds };
    }),
  }));
  return { draft: removedCount === 0 ? draft : { ...draft, blocks }, removedCount };
};

export const withDeletedDrillsAsCustomBlocks = (draft: PlanDraft, existingDrillIds: Set<number>) => {
  let convertedCount = 0;
  const blocks = draft.blocks.map((block) => {
    if (!block.drill || existingDrillIds.has(block.drill.id)) return block;
    convertedCount += 1;
    return { ...block, drill: null, customTitle: block.drill.title };
  });
  return { draft: convertedCount === 0 ? draft : { ...draft, blocks }, convertedCount };
};

const isWholeNumberInRange =(value: number, max: number) => Number.isInteger(value) && value >= 1 && value <= max;

export const validateDraft = (draft: PlanDraft): string[] => {
  const problems: string[] = [];
  if (!draft.title.trim()) problems.push("Give the plan a title.");
  if (!isWholeNumberInRange(draft.plannedMinutes, MAX_PLANNED_MINUTES))
    problems.push(`Planned length must be 1–${MAX_PLANNED_MINUTES} minutes.`);
  if (draft.blocks.length > MAX_BLOCKS) problems.push(`A plan can have at most ${MAX_BLOCKS} blocks.`);
  draft.blocks.forEach((block, index) => {
    if (!isWholeNumberInRange(block.minutes, MAX_BLOCK_MINUTES))
      problems.push(`Block ${index + 1}: minutes must be 1–${MAX_BLOCK_MINUTES}.`);
    if (!block.drill && !block.customTitle.trim()) problems.push(`Block ${index + 1}: give the custom block a title.`);
    if (block.groups.length > MAX_GROUPS_PER_BLOCK)
      problems.push(`Block ${index + 1}: at most ${MAX_GROUPS_PER_BLOCK} groups.`);
    if (block.groups.some((group) => !group.name.trim())) problems.push(`Block ${index + 1}: every group needs a name.`);
  });
  return problems;
};
