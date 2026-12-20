import { useState } from "react";
import { useCreateFormations } from "../../hooks/useFormation"
import { useTeams } from "../../hooks/useTeams";
import { toast } from "react-toastify";
import { Modal, ModalBody, ModalFooter } from "../ui/Modal"
import { Button } from "../ui/Button"
import { Input, Select } from "../ui/Input"
import { UserProfileDTO } from "../../types/dtos"
import { FORMATION_TEMPLATE_OPTIONS } from "../../constants/formationTemplates"
import { getAllMemberships, isTeamStaff } from "../../utils/teamMembership";

interface CreateFormationModalProps {
  loggedInUser: UserProfileDTO;
  setCreateFormationModal: (value: boolean) => void;
  setFormationModal: (value: boolean) => void;
  setFormationId: (value: number | null) => void;
}

export const CreateFormationModal = ({ loggedInUser, setCreateFormationModal, setFormationModal, setFormationId}: CreateFormationModalProps) => {
  const {mutate} = useCreateFormations()
  const { data: teamNames } = useTeams()
  const [formation, setFormation] = useState<{ description: string; name: string; teamId: string; template: string }>({ description: "", name: "", teamId: "", template: "4-4-2" });
  const handleSubmit = () => {
    if (!formation.description && !formation.name && formation.teamId !== "0") return toast.error("no valid entries")

    const userTeam = getAllMemberships(loggedInUser).find((membership) => membership.teamId === parseInt(formation.teamId))
    if (!userTeam || !isTeamStaff(userTeam.role)) {
      return toast.error("You don't have permission to create formations for this team")
    }

    mutate({ ...formation, teamId: parseInt(formation.teamId), template: formation.template } as any, {
        onSuccess: (newFormation: any) => {
        setFormationId(newFormation.id)
        setFormation({ description: "", name: "", teamId: "", template: "4-4-2" })
        setCreateFormationModal(false)
    }})
  }
  return (
    <Modal isOpen={true} onClose={() => {setCreateFormationModal(false); setFormationModal(true)}} title="Create New Formation" size="md">
      <ModalBody>
        <Input
          label="Description"
          value={formation.description}
          onChange={(e) => setFormation({ ...formation, description: e.target.value })}
          className="mb-2"
        />
        <Input
          label="Formation Name"
          value={formation.name}
          onChange={(e) => setFormation({ ...formation, name: e.target.value })}
          className="mb-2"
        />
        <Select
          label="Formation Template"
          value={formation.template}
          onChange={(e) => setFormation({ ...formation, template: e.target.value })}
          options={FORMATION_TEMPLATE_OPTIONS}
          className="mb-2"
        />
        <Select
          label="Team"
          value={formation.teamId}
          onChange={(e) => setFormation({ ...formation, teamId: e.target.value })}
          options={[
            { value: "", label: "Choose a team" },
            ...getAllMemberships(loggedInUser).map((membership) => ({
              value: membership.teamId,
              label: teamNames?.find(t => t.id === membership.teamId)?.name ?? "Unknown Team"
            }))
          ]}
        />
      </ModalBody>
      <ModalFooter>
        <Button variant="ghost" onClick={() => {setCreateFormationModal(false); setFormationModal(true)}}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSubmit}>
          Create
        </Button>
      </ModalFooter>
    </Modal>
  )
}