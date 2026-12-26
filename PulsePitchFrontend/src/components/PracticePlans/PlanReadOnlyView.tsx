import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ClipboardList, Video } from "lucide-react";
import { Card, PageHeader } from "../ui";
import { DrillDTO } from "../../types/drills";
import { PracticePlanDTO } from "../../types/practicePlans";
import { DrillDetailModal } from "../Drills/DrillDetailModal";
import { RunningTotal } from "./PlanTimeline";
import { blockTitle, totalMinutes } from "./planDraft";
import { formatPlanStatus } from "./planStatus";
import { usePlanRoster } from "./usePlanRoster";

interface PlanReadOnlyViewProps {
  plan: PracticePlanDTO;
  plansPath: string;
}

export const PlanReadOnlyView = ({ plan, plansPath }: PlanReadOnlyViewProps) => {
  const [viewedDrill, setViewedDrill] = useState<DrillDTO | null>(null);
  const roster = usePlanRoster(plan.teamId);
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
            const title = blockTitle({ drill: item.drill, customTitle: item.customTitle ?? "" });
            const drill = item.drill;
            return (
              <li key={item.id}>
                <Card className="p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    {drill ? (
                      <button
                        type="button"
                        onClick={() => setViewedDrill(drill)}
                        className="flex items-center gap-2 rounded text-left font-semibold text-neutral-900 hover:text-primary-700 hover:underline focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        {title}
                        {drill.videoUrl && <Video className="h-4 w-4 text-neutral-400" aria-label="Has a video" />}
                      </button>
                    ) : (
                      <h2 className="font-semibold text-neutral-900">{title}</h2>
                    )}
                    <span className="flex-shrink-0 text-sm tabular-nums text-neutral-500">
                      {start}–{elapsed} min
                    </span>
                  </div>
                  {drill && <p className="mt-1 text-sm text-neutral-600">{drill.description}</p>}
                  {item.formationName && (
                    <p className="mt-2 text-sm text-neutral-700">
                      <span className="font-medium">Formation:</span> {item.formationName}
                    </p>
                  )}
                  {item.groups.length > 0 && (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {item.groups.map((group, groupIndex) => (
                        <div key={groupIndex} className="rounded-lg bg-neutral-50 px-3 py-2 text-sm">
                          <p className="font-medium text-neutral-900">{group.name}</p>
                          <p className="text-neutral-600">
                            {group.playerIds.length === 0 ? "No players yet" : group.playerIds.map(roster.nameOf).join(", ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  {item.notes && <p className="mt-2 whitespace-pre-line text-sm text-neutral-800">{item.notes}</p>}
                </Card>
              </li>
            );
          })}
        </ol>
      </div>

      {viewedDrill && <DrillDetailModal drill={viewedDrill} onClose={() => setViewedDrill(null)} />}
    </div>
  );
};
