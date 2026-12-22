import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, Layout, Plus } from "lucide-react";
import { useGetFormationsByTeamId } from "../../hooks/useFormation";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import { Button, Card, EmptyState, PageHeader } from "../ui";
import { LoadingSpinner } from "../LoadingPage";
import { CreateFormationModal } from "./CreateFormationModal";
import { FormationPreviewCard } from "./FormationPreviewCard";

export const TacticalView = () => {
  const navigate = useNavigate();
  const { teamId, team, isStaff } = useCurrentTeam();
  const { data: formations, isLoading } = useGetFormationsByTeamId(teamId);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <>
      <PageHeader
        eyebrow={team?.name}
        title="Tactics"
        subtitle={isStaff ? "Build formations and walk your squad through set plays" : "Your team's formations"}
        icon={ClipboardList}
        actions={
          isStaff && (
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="mr-1 h-4 w-4" />
              New formation
            </Button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner label="Loading formations..." />
      ) : !formations?.length ? (
        <Card>
          <EmptyState
            icon={Layout}
            title="No formations yet"
            description={
              isStaff
                ? "Start from a template like 4-4-2, then drag players into place."
                : "Your coaches haven't shared any formations yet."
            }
            actionLabel={isStaff ? "Create a formation" : undefined}
            onAction={isStaff ? () => setShowCreate(true) : undefined}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {formations.map((formation) => (
            <FormationPreviewCard
              key={formation.id}
              formation={formation}
              onOpen={() => navigate(`/teams/${teamId}/tactics/${formation.id}`)}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateFormationModal
          teamId={teamId}
          onClose={() => setShowCreate(false)}
          onCreated={(formationId) => navigate(`/teams/${teamId}/tactics/${formationId}`)}
        />
      )}
    </>
  );
};
