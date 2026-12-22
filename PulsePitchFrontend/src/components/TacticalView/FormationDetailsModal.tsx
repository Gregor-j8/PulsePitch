import { FormEvent, useState } from "react";
import { toast } from "react-toastify";
import { Trash2 } from "lucide-react";
import { useDeleteFormations, useEditFormations } from "../../hooks/useFormation";
import { FormationsDTO } from "../../types";
import { Button, ConfirmDialog, Input, Modal, ModalBody, ModalFooter, Textarea } from "../ui";

interface FormationDetailsModalProps {
  formation: FormationsDTO;
  onClose: () => void;
  onDeleted: () => void;
}

export const FormationDetailsModal = ({ formation, onClose, onDeleted }: FormationDetailsModalProps) => {
  const editFormation = useEditFormations();
  const deleteFormation = useDeleteFormations();
  const [name, setName] = useState(formation.name ?? "");
  const [description, setDescription] = useState(formation.description ?? "");
  const [nameError, setNameError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError("Give the formation a name");
      return;
    }
    try {
      await editFormation.mutateAsync({ id: formation.id, data: { name: name.trim(), description: description.trim() } });
      toast.success("Formation updated.");
      onClose();
    } catch {
      toast.error("Couldn't save the formation. Please try again.");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteFormation.mutateAsync(formation.id);
      toast.success(`${formation.name || "Formation"} deleted.`);
      onDeleted();
    } catch {
      toast.error("Couldn't delete the formation. Please try again.");
      setConfirmDelete(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Formation details" size="sm">
      <form onSubmit={handleSave} noValidate>
        <ModalBody className="space-y-4">
          <Input
            label="Name"
            value={name}
            error={nameError}
            onChange={(e) => {
              setName(e.target.value);
              setNameError(undefined);
            }}
          />
          <Textarea label="Notes" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </ModalBody>
        <ModalFooter className="justify-between">
          <Button type="button" variant="ghost" size="sm" className="text-danger-600 hover:bg-danger-50" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="mr-2 h-4 w-4" />
            Delete formation
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={editFormation.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={editFormation.isPending}>
              Save
            </Button>
          </div>
        </ModalFooter>
      </form>
      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
        title="Delete formation"
        message={`Delete "${formation.name || "this formation"}"? This can't be undone.`}
        confirmText="Delete"
        isLoading={deleteFormation.isPending}
      />
    </Modal>
  );
};
