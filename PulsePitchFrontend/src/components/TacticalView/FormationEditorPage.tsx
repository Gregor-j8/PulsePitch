import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Clapperboard, LayoutGrid, Settings2 } from "lucide-react";
import { useGetFormationsById } from "../../hooks/useFormation";
import { usePlayersByFormationId } from "../../hooks/usePlayersInFormation";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import { Button } from "../ui";
import { LoadingSpinner } from "../LoadingPage";
import { NotFound } from "../NotFound";
import { FormationDetailsModal } from "./FormationDetailsModal";
import { PitchComponent } from "./PitchComponent";
import { WalkthroughPlannerCanvas } from "./WalkthroughPlanner/WalkthroughPlannerCanvas";

type EditorTab = "formation" | "walkthrough";

const TABS: { key: EditorTab; label: string; icon: typeof LayoutGrid }[] = [
  { key: "formation", label: "Formation", icon: LayoutGrid },
  { key: "walkthrough", label: "Walkthrough", icon: Clapperboard },
];

export const FormationEditorPage = () => {
  const navigate = useNavigate();
  const { formationId: formationIdParam } = useParams();
  const formationId = Number(formationIdParam);
  const { teamId, isStaff } = useCurrentTeam();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showDetails, setShowDetails] = useState(false);

  const { data: formation, isLoading, isError } = useGetFormationsById(Number.isFinite(formationId) ? formationId : undefined);
  const { data: players } = usePlayersByFormationId(formationId);

  const tactics = `/teams/${teamId}/tactics`;
  const activeTab: EditorTab = isStaff && searchParams.get("view") === "walkthrough" ? "walkthrough" : "formation";
  const selectTab = (tab: EditorTab) => setSearchParams(tab === "walkthrough" ? { view: "walkthrough" } : {}, { replace: true });

  if (!Number.isFinite(formationId) || isError) return <NotFound />;
  if (isLoading || !formation) return <LoadingSpinner label="Loading formation..." />;
  if (formation.teamId !== teamId) return <Navigate to={tactics} replace />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link to={tactics} className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-neutral-500 hover:text-neutral-900">
            <ArrowLeft className="h-4 w-4" />
            Formations
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold text-neutral-900">{formation.name || "Untitled formation"}</h1>
            {formation.template && (
              <span className="rounded-md bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700">{formation.template}</span>
            )}
          </div>
          {formation.description && <p className="mt-1 max-w-2xl text-sm text-neutral-500">{formation.description}</p>}
        </div>

        <div className="flex items-center gap-2">
          {isStaff && (
            <div role="tablist" aria-label="Editor mode" className="flex gap-1 rounded-lg bg-neutral-100 p-1">
              {TABS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  onClick={() => selectTab(key)}
                  className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    activeTab === key ? "bg-surface text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          )}
          {isStaff && (
            <Button variant="ghost" size="sm" onClick={() => setShowDetails(true)}>
              <Settings2 className="mr-2 h-4 w-4" />
              Details
            </Button>
          )}
        </div>
      </div>

      {activeTab === "formation" ? (
        <PitchComponent formationId={formationId} canEdit={isStaff} />
      ) : players ? (
        <WalkthroughPlannerCanvas key={formationId} formationId={formationId} players={players} />
      ) : (
        <LoadingSpinner label="Loading players..." />
      )}

      {showDetails && (
        <FormationDetailsModal formation={formation} onClose={() => setShowDetails(false)} onDeleted={() => navigate(tactics, { replace: true })} />
      )}
    </div>
  );
};
