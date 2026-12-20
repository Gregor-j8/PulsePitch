import { useState } from "react"
import { useGetFormationsByTeamId } from "../../hooks/useFormation"
import { PitchComponent } from "./PitchComponent"
import {CreateFormationModal} from "./CreateFormationModal"
import { FormationPreviewCard } from "./FormationPreviewCard"
import { Button } from "../ui/Button"
import { Card, EmptyState, PageHeader } from "../ui"
import { ClipboardList, Layout, Plus } from "lucide-react"
import { useCurrentTeam } from "../../hooks/useCurrentTeam"

export const TacticalView = () => {
    const [formationId, setFormationId] = useState<number | null>(0)
    const  [createFormationModal, setCreateFormationModal] = useState<boolean>(false)
    const { loggedInUser, teamId, team, isStaff: canManageFormations } = useCurrentTeam()
    const {data: formations } = useGetFormationsByTeamId(teamId)

    const hasFormations = formations && formations.length > 0;

      return (
        <>
          <div>
            {formationId ? (
              <PitchComponent formationId={formationId} setFormationModal={() => setFormationId(0)} setCreateFormationModal={setCreateFormationModal} setFormationId={setFormationId} canManageFormations={canManageFormations} />
            ) : createFormationModal ? (
              <CreateFormationModal loggedInUser={loggedInUser} setFormationModal={() => {}} setCreateFormationModal={setCreateFormationModal} setFormationId={setFormationId}/>
            ) : (
              <div className="space-y-6">
                <PageHeader
                  eyebrow={team?.name}
                  title="Tactics"
                  subtitle="Formations and set-piece walkthroughs"
                  icon={ClipboardList}
                  actions={canManageFormations && (
                    <Button
                      variant="primary"
                      onClick={() => { setFormationId(null); setCreateFormationModal(true); }}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      New formation
                    </Button>
                  )}
                />

                {!hasFormations ? (
                  <Card>
                  <EmptyState
                    icon={Layout}
                    title="No Formations Yet"
                    description={canManageFormations ? "Create your first formation to get started with tactical planning." : "No formations have been created for this team yet."}
                    actionLabel={canManageFormations ? "Create Formation" : undefined}
                    onAction={canManageFormations ? () => setCreateFormationModal(true) : undefined}
                  />
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {formations?.map((formation) => (
                      <FormationPreviewCard
                        key={formation.id}
                        formation={formation}
                        onClick={() => setFormationId(formation.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )
}