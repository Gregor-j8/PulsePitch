import { ExternalLink, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { useState } from "react";
import { Button, ConfirmDialog, Modal, ModalBody, ModalFooter } from "../ui";
import { DrillDTO } from "../../types/drills";
import { useDeleteDrill } from "../../hooks/useDrills";
import { formatPlayers } from "./drillFormat";
import { getEmbedUrl } from "./videoEmbed";

interface DrillDetailModalProps {
  drill: DrillDTO;
  canDelete?: boolean;
  onClose: () => void;
}

const splitLines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

export const DrillDetailModal = ({ drill, canDelete = false, onClose }: DrillDetailModalProps) => {
  const deleteDrill = useDeleteDrill();
  const coachingPoints = splitLines(drill.coachingPoints);
  const embedUrl = drill.videoUrl ? getEmbedUrl(drill.videoUrl) : null;
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const handleDelete = () => {
    deleteDrill.mutate(drill.id, {
      onSuccess: () => {
        toast.success("Drill deleted");
        onClose();
      },
      onError: () => {
        setIsConfirmingDelete(false);
        toast.error("Couldn't delete the drill. Only this team's coaches and managers can.");
      },
    });
  };

  return (
    <Modal isOpen onClose={onClose} title={drill.title} size="lg">
      <ModalBody className="space-y-5">
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 font-medium">{drill.category}</span>
          <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">{drill.durationMinutes} min</span>
          <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">{formatPlayers(drill)}</span>
          {!drill.isStarter && <span className="px-2 py-0.5 rounded-full bg-accent-100 text-accent-700">Team drill</span>}
        </div>

        <section>
          <h3 className="font-semibold text-neutral-900 mb-1">How it runs</h3>
          <p className="text-neutral-700 whitespace-pre-line">{drill.description}</p>
        </section>

        {drill.setup && (
          <section>
            <h3 className="font-semibold text-neutral-900 mb-1">Setup</h3>
            <p className="text-neutral-700 whitespace-pre-line">{drill.setup}</p>
          </section>
        )}

        {coachingPoints.length > 0 && (
          <section>
            <h3 className="font-semibold text-neutral-900 mb-1">Coaching points</h3>
            <ul className="list-disc pl-5 space-y-1 text-neutral-700">
              {coachingPoints.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </section>
        )}

        {drill.equipment && (
          <section>
            <h3 className="font-semibold text-neutral-900 mb-1">Equipment</h3>
            <p className="text-neutral-700">{drill.equipment}</p>
          </section>
        )}

        {drill.videoUrl && (
          <section className="space-y-2">
            {embedUrl && (
              <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                <iframe
                  src={embedUrl}
                  title={`${drill.title} video`}
                  className="w-full h-full"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  allowFullScreen
                />
              </div>
            )}
            <a href={drill.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-600 hover:underline">
              <ExternalLink className="w-4 h-4" /> {embedUrl ? "Open on the video site" : "Watch video"}
            </a>
          </section>
        )}
      </ModalBody>
      <ModalFooter>
        {canDelete && (
          <Button variant="danger" onClick={() => setIsConfirmingDelete(true)}>
            <Trash2 className="w-4 h-4 mr-2 inline" /> Delete
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </ModalFooter>
      <ConfirmDialog
        isOpen={isConfirmingDelete}
        onClose={() => setIsConfirmingDelete(false)}
        onConfirm={handleDelete}
        title="Delete drill"
        message={`Delete "${drill.title}"? Practice plans that use it keep the block under the same name, without the drill details.`}
        confirmText="Delete"
        isLoading={deleteDrill.isPending}
      />
    </Modal>
  );
};
