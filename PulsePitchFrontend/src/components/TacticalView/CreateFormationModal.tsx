import { FormEvent, useState } from "react";
import { toast } from "react-toastify";
import { useCreateFormations } from "../../hooks/useFormation";
import { FORMATION_TEMPLATE_OPTIONS } from "../../constants/formationTemplates";
import { Button, Input, Modal, ModalBody, ModalFooter, Select, Textarea } from "../ui";

interface CreateFormationModalProps {
  teamId: number;
  onClose: () => void;
  onCreated: (formationId: number) => void;
}

const DEFAULT_TEMPLATE = "4-4-2";

export const CreateFormationModal = ({ teamId, onClose, onCreated }: CreateFormationModalProps) => {
  const createFormation = useCreateFormations();
  const [name, setName] = useState("");
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [description, setDescription] = useState("");
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError("Give the formation a name");
      return;
    }
    try {
      const created = await createFormation.mutateAsync({ name: name.trim(), description: description.trim(), template, teamId });
      toast.success(`${created.name} created.`);
      onClose();
      onCreated(created.id);
    } catch {
      toast.error("Couldn't create the formation. Please try again.");
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="New formation" size="sm">
      <form onSubmit={handleSubmit} noValidate>
        <ModalBody className="space-y-4">
          <Input
            label="Name"
            placeholder="e.g. Saturday starting XI"
            value={name}
            error={nameError}
            onChange={(e) => {
              setName(e.target.value);
              setNameError(undefined);
            }}
          />
          <Select
            label="Start from"
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            options={FORMATION_TEMPLATE_OPTIONS}
            helperText="Players are placed for you; drag them to adjust."
          />
          <Textarea label="Notes (optional)" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={createFormation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={createFormation.isPending}>
            Create formation
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
};
