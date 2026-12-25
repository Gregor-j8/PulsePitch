import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ClipboardList, Clock, Copy, Plus } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, SkeletonRows, Tabs } from "../ui";
import { PracticePlanSummaryDTO } from "../../types/practicePlans";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import { useCopyPracticePlan, usePracticePlans } from "../../hooks/usePracticePlans";
import { getApiErrorMessage } from "../../utils/apiError";
import { getRelativeTime } from "../../utils/dateFormat";
import { formatPlanStatus } from "./planStatus";

type PlanTab = "drafts" | "templates" | "scheduled";

const belongsToTab = (plan: PracticePlanSummaryDTO, tab: PlanTab) => {
  if (tab === "templates") return plan.isTemplate;
  if (tab === "scheduled") return plan.teamEventId !== null;
  return !plan.isTemplate && plan.teamEventId === null;
};

const byEventStart = (a: PracticePlanSummaryDTO, b: PracticePlanSummaryDTO) =>
  (a.eventStart ?? "").localeCompare(b.eventStart ?? "");

export const PracticePlanList = () => {
  const navigate = useNavigate();
  const { teamId, team, isStaff } = useCurrentTeam();
  const { data: plans = [], isLoading, isError } = usePracticePlans(teamId);
  const copyPlan = useCopyPracticePlan();
  const [tab, setTab] = useState<PlanTab>(isStaff ? "drafts" : "scheduled");
  const plansPath = `/teams/${teamId}/practices`;

  const tabs = isStaff
    ? [
        { key: "drafts" as const, label: "Drafts", badge: plans.filter((p) => belongsToTab(p, "drafts")).length },
        { key: "templates" as const, label: "Templates", badge: plans.filter((p) => belongsToTab(p, "templates")).length },
        { key: "scheduled" as const, label: "Scheduled", badge: plans.filter((p) => belongsToTab(p, "scheduled")).length },
      ]
    : [{ key: "scheduled" as const, label: "Scheduled" }];

  const visiblePlans = plans.filter((plan) => belongsToTab(plan, tab));
  if (tab === "scheduled") visiblePlans.sort(byEventStart);

  const startFromTemplate = (templateId: number) =>
    copyPlan.mutate(
      { id: templateId, copy: { asTemplate: false } },
      {
        onSuccess: (plan) => navigate(`${plansPath}/${plan.id}`),
        onError: (error) => toast.error(getApiErrorMessage(error, "Couldn't start a plan from that template.")),
      },
    );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <PageHeader
        title="Practice Plans"
        subtitle={team?.name}
        icon={ClipboardList}
        actions={
          isStaff && (
            <>
              <Button variant="outline" onClick={() => navigate(`${plansPath}/new?template=1`)}>
                New template
              </Button>
              <Button onClick={() => navigate(`${plansPath}/new`)}>
                <Plus className="mr-2 inline h-4 w-4" />
                New plan
              </Button>
            </>
          )
        }
      >
        <Tabs items={tabs} activeKey={tab} onChange={setTab} ariaLabel="Practice plan lists" />
      </PageHeader>

      {isLoading && <SkeletonRows count={4} label="Loading practice plans" />}
      {isError && <p className="text-danger-600">Couldn't load practice plans.</p>}

      {!isLoading && !isError && visiblePlans.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title={tab === "scheduled" ? "No scheduled practices" : tab === "templates" ? "No templates yet" : "No drafts"}
          description={
            !isStaff
              ? "When a coach schedules a practice with a plan, it shows up here."
              : tab === "templates"
                ? "Open a plan and choose Save as template to reuse it."
                : "Build a practice from the drill library, then save or schedule it."
          }
          actionLabel={isStaff && tab === "drafts" ? "New plan" : undefined}
          onAction={isStaff && tab === "drafts" ? () => navigate(`${plansPath}/new`) : undefined}
        />
      )}

      <ul className="space-y-3">
        {visiblePlans.map((plan) => (
          <li key={plan.id}>
            <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <Link to={`${plansPath}/${plan.id}`} className="min-w-0 flex-1 rounded focus:outline-none focus:ring-2 focus:ring-primary-500">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{formatPlanStatus(plan)}</p>
                <p className="truncate font-semibold text-neutral-900">{plan.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500">
                  {plan.focus && <span>{plan.focus}</span>}
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    <span className={plan.totalMinutes > plan.plannedMinutes ? "text-danger-600" : undefined}>
                      {plan.totalMinutes} / {plan.plannedMinutes} min
                    </span>
                  </span>
                  <span>
                    {plan.itemCount} {plan.itemCount === 1 ? "block" : "blocks"}
                  </span>
                  {isStaff && <span>Updated {getRelativeTime(plan.updatedAt)}</span>}
                </p>
              </Link>
              {isStaff && plan.isTemplate && (
                <Button variant="outline" size="sm" onClick={() => startFromTemplate(plan.id)} disabled={copyPlan.isPending}>
                  <Copy className="mr-1 h-4 w-4" />
                  Use template
                </Button>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
};
