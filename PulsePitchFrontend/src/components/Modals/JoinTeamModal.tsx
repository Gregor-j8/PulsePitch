import { useState } from "react"
import { useJoinTeam } from "../../hooks/useTeams"
import { useNavigate } from "react-router-dom"
import { toast } from "react-toastify"
import { Modal, ModalBody, ModalFooter } from "../ui/Modal"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import { UserProfileDTO } from "../../types"

interface JoinTeamModalProps {
  onClose: () => void;
  loggedInUser: UserProfileDTO;
  onJoined: () => Promise<void> | void;
}

interface JoinTeamErrors {
  name?: string;
  code?: string;
}

export const JoinTeamModal = ({ onClose, loggedInUser, onJoined }: JoinTeamModalProps) => {
  const navigate = useNavigate()
  const [name, setName] = useState<string>('')
  const [code, setCode] = useState<string>('')
  const [errors, setErrors] = useState<JoinTeamErrors>({})
  const JoinTeam = useJoinTeam()

  const validate = (): JoinTeamErrors => {
    const newErrors: JoinTeamErrors = {}
    if (!name.trim()) {
      newErrors.name = 'Team name is required'
    }
    if (!code.trim()) {
      newErrors.code = 'Team code is required'
    }
    return newErrors
  }

  const handleCreate = () => {
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})
    JoinTeam.mutate(
      { teamName: name, joinCode: code, playerId: loggedInUser?.id },
      {
        onSuccess: async () => {
          await onJoined()
          toast.success(`You joined ${name}!`)
          onClose()
          navigate("/")
        },
        onError: () => {
          toast.error("Your team code or team name is incorrect please try again")
        }
      }
    )}

  return (
    <Modal isOpen={true} onClose={onClose} title="Join Team" size="md">
      <ModalBody>
        <Input
          label="Team Name"
          type="text"
          name="teamName"
          placeholder="Enter your team name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          className="mb-4"
        />
        <Input
          label="Team Code"
          type="text"
          name="teamCode"
          placeholder="Enter team code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          error={errors.code}
        />
      </ModalBody>
      <ModalFooter>
        <Button variant="ghost" onClick={onClose} disabled={JoinTeam.isPending}>
          Cancel
        </Button>
        <Button variant="success" onClick={handleCreate} loading={JoinTeam.isPending}>
          Join
        </Button>
      </ModalFooter>
    </Modal>
  )
}