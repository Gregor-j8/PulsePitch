import { Link } from "react-router-dom";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { Card, PageHeader } from "../ui";
import { PracticePlanDTO } from "../../types/practicePlans";
import { RunningTotal } from "./PlanTimeline";
import { blockTitle, totalMinutes } from "./planDraft";
import { formatPlanStatus } from "./planStatus";

interface PlanReadOnlyViewProps {
  plan: PracticePlanDTO;
  plansPath: string;
}

export const PlanReadOnlyView = ({ plan, plansPath }: PlanReadOnlyViewProps) => {
  let elapsed = 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <PageHeader
        title={plan.title}
        eyebrow={formatPlanStatus(plan)}
        subtitle={plan.focus || undefined}
        icon={ClipboardList}
        actions={
          <Link to={plansPath} className="inline-flex items-center text-sm font-medium text-neutral-600 hover:text-neutral-900">
            <ArrowLeft className="mr-1 h-4 w-4" />
            All plans
          </Link>
        }
      />

      <div className="space-y-4">
        <RunningTotal total={totalMinutes(plan.items)} planned={plan.plannedMinutes} />
        {plan.notes && <p className="whitespace-pre-line text-sm text-neutral-700">{plan.notes}</p>}

        <ol className="space-y-2">
          {plan.items.map((item) => {
            const start = elapsed;
            elapsed += item.minutes;
            return (
              <li key={item.id}>
                <Card className="p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-semibold text-neutral-900">{blockTitle({ drill: item.drill, customTitle: item.customTitle ?? "" })}</h2>
                    <span className="text-sm tabular-nums text-neutral-500">
                      {start}–{elapsed} min
                    </span>
                  </div>
                  {item.drill && <p className="mt-1 text-sm text-neutral-600">{item.drill.description}</p>}
                  {item.notes && <p className="mt-2 whitespace-pre-line text-sm text-neutral-800">{item.notes}</p>}
                </Card>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};
