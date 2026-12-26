import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ClipboardList } from "lucide-react";
import { Button, Select } from "../ui";
import { useAttachPracticePlan, usePracticePlans } from "../../hooks/usePracticePlans";
import { getApiErrorMessage } from "../../utils/apiError";

interface AttachPracticePlanProps {
  teamEventId: number;
  teamId: number;
  onDone: () => void;
}

const BLANK_PLAN = "";

const PlanPicker = ({ teamEventId, teamId, onDone, onCancel }: AttachPracticePlanProps & { onCancel: () => void }) => {
  const navigate = useNavigate();
  const { data: plans = [], isLoading } = usePracticePlans(teamId);
  const attachPlan = useAttachPracticePlan();
  const [sourceId, setSourceId] = useState(BLANK_PLAN);

  const reusablePlans = plans.filter((plan) => plan.teamEventId === null);
  const options = [
    { value: BLANK_PLAN, label: "Blank plan" },
    ...reusablePlans
      .filter((plan) => plan.isTemplate)
      .map((plan) => ({ value: String(plan.id), label: `Template · ${plan.title} (${plan.totalMinutes} min)` })),
    ...reusablePlans
      .filter((plan) => !plan.isTemplate)
      .map((plan) => ({ value: String(plan.id), label: `Draft · ${plan.title} (${plan.totalMinutes} min)` })),
  ];

  // mutateAsync rather than mutate callbacks: the refetched event plan replaces this picker with the plan link,
  // and React Query skips mutate's per-call callbacks once the calling component has unmounted.
  const create = async () => {
    try {
      const plan = await attachPlan.mutateAsync({
        teamEventId,
        attach: { sourcePlanId: sourceId === BLANK_PLAN ? null : Number(sourceId) },
      });
      toast.success("Practice plan added");
      onDone();
      navigate(`/teams/${teamId}/practices/${plan.id}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't add a practice plan."));
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-neutral-200 px-4 py-3">
      <Select
        label="Start from"
        value={sourceId}
        onChange={(e) => setSourceId(e.target.value)}
        options={options}
        disabled={isLoading}
        helperText="Templates and drafts are copied, so the original stays as it is."
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={attachPlan.isPending}>
          Cancel
        </Button>
        <Button size="sm" onClick={create} loading={attachPlan.isPending}>
          Create plan
        </Button>
      </div>
    </div>
  );
};

export const AttachPracticePlan = (props: AttachPracticePlanProps) => {
  const [isPicking, setIsPicking] = useState(false);

  if (isPicking) return <PlanPicker {...props} onCancel={() => setIsPicking(false)} />;

  return (
    <button
      type="button"
      onClick={() => setIsPicking(true)}
      className="flex w-full items-center gap-3 rounded-lg border border-dashed border-neutral-300 px-4 py-3 text-left text-sm hover:border-primary-300 hover:bg-primary-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
    >
      <ClipboardList className="h-5 w-5 flex-shrink-0 text-neutral-400" />
      <span>
        <span className="block font-semibold text-neutral-800">Add a practice plan</span>
        <span className="block text-neutral-500">Start blank or from a template or draft.</span>
      </span>
    </button>
  );
};
