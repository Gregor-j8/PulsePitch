import { FormEvent, useState } from "react";
import { addMinutes, format } from "date-fns";
import { Button, Input, Modal, ModalBody, ModalFooter } from "../ui";
import { SchedulePracticePlanDTO } from "../../types/practicePlans";

interface SchedulePlanModalProps {
  plannedMinutes: number;
  isSubmitting: boolean;
  onSchedule: (schedule: SchedulePracticePlanDTO) => void;
  onClose: () => void;
}

const DATE_TIME_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

export const SchedulePlanModal = ({ plannedMinutes, isSubmitting, onSchedule, onClose }: SchedulePlanModalProps) => {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const defaultEnd = start ? format(addMinutes(new Date(start), plannedMinutes), DATE_TIME_INPUT_FORMAT) : "";
  const endError = start && end && end <= start ? "End must be after the start." : undefined;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!start || endError) return;
    onSchedule({ start, end: end || undefined });
  };

  return (
    <Modal isOpen onClose={onClose} title="Schedule this practice" size="sm">
      <form onSubmit={handleSubmit}>
        <ModalBody className="space-y-4">
          <p className="text-sm text-neutral-600">
            This adds a Practice to the team calendar with a copy of this plan. Later edits to this plan won't change the
            scheduled copy.
          </p>
          <Input type="datetime-local" label="Start" required value={start} onChange={(e) => setStart(e.target.value)} />
          <Input
            type="datetime-local"
            label="End"
            value={end}
            min={start || undefined}
            onChange={(e) => setEnd(e.target.value)}
            error={endError}
            helperText={defaultEnd ? `Leave empty to end at ${format(new Date(defaultEnd), "p")} (planned length).` : undefined}
          />
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={!start || !!endError}>
            Schedule
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
};
