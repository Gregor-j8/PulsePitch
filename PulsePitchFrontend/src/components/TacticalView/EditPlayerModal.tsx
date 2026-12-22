import { FormEvent, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { Trash2 } from "lucide-react";
import { PlayersInFormationDTO } from "../../types/dtos";
import { Button, ConfirmDialog, Input, Modal, ModalBody, ModalFooter } from "../ui";

interface EditPlayerModalProps {
  player: PlayersInFormationDTO;
  onClose: () => void;
  onSave: (player: PlayersInFormationDTO) => void;
  onDelete: (player: PlayersInFormationDTO) => Promise<void>;
  isDeleting: boolean;
}

const SWATCHES = [
  { color: "#3B82F6", label: "Blue" },
  { color: "#EF4444", label: "Red" },
  { color: "#10B981", label: "Green" },
  { color: "#F59E0B", label: "Orange" },
  { color: "#8B5CF6", label: "Purple" },
  { color: "#FCD34D", label: "Yellow" },
  { color: "#111827", label: "Black" },
  { color: "#FFFFFF", label: "White" },
];
const DEFAULT_COLOR = "#3B82F6";

export const EditPlayerModal = ({ player, onClose, onSave, onDelete, isDeleting }: EditPlayerModalProps) => {
  const [name, setName] = useState(player.name ?? "");
  const [role, setRole] = useState(player.role ?? "");
  const [color, setColor] = useState(player.color || DEFAULT_COLOR);
  const [note, setNote] = useState(player.note ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ ...player, name: name.trim(), role: role.trim(), color, note });
  };

  return (
    <Modal isOpen onClose={onClose} title={`Player ${player.positionId}`} size="sm">
      <form onSubmit={handleSubmit}>
        <ModalBody className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Name" value={name} placeholder="e.g. Sam Carter" onChange={(e) => setName(e.target.value)} />
            <Input label="Role" value={role} placeholder="e.g. GK, CB, ST" onChange={(e) => setRole(e.target.value)} />
          </div>
          <Input label="Notes" value={note} placeholder="Instructions for this position" onChange={(e) => setNote(e.target.value)} />

          <div>
            <p className="mb-2 text-sm font-medium text-neutral-700">Shirt colour</p>
            <div className="flex flex-col gap-4 sm:flex-row">
              <HexColorPicker color={color} onChange={setColor} style={{ width: "100%", maxWidth: 200, height: 150 }} />
              <div className="flex-1 space-y-3">
                <div className="grid grid-cols-4 gap-2">
                  {SWATCHES.map((swatch) => (
                    <button
                      key={swatch.color}
                      type="button"
                      onClick={() => setColor(swatch.color)}
                      title={swatch.label}
                      aria-label={swatch.label}
                      aria-pressed={color.toLowerCase() === swatch.color.toLowerCase()}
                      className="h-8 rounded-md border-2 border-neutral-200 aria-pressed:border-neutral-900"
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                </div>
                <Input aria-label="Hex colour" value={color} onChange={(e) => setColor(e.target.value)} />
              </div>
            </div>
          </div>
        </ModalBody>
        <ModalFooter className="justify-between">
          <Button type="button" variant="ghost" size="sm" className="text-danger-600 hover:bg-danger-50" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="mr-2 h-4 w-4" />
            Remove
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </ModalFooter>
      </form>
      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void onDelete(player).finally(() => setConfirmDelete(false))}
        title="Remove player"
        message={`Remove ${player.name || "this player"} from the formation? This can't be undone.`}
        confirmText="Remove"
        isLoading={isDeleting}
      />
    </Modal>
  );
};
