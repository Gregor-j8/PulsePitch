import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { format, isSameDay } from "date-fns";
import { ClipboardList, Clock, Pencil, Trash2, Users } from "lucide-react";
import { useDeleteTeamEvent, useEditTeamEvent, useGetEventsForDropdown } from "../../hooks/useEvents";
import { useDeleteTeamGame, useEditTeamGame } from "../../hooks/UseGames";
import { useTeams } from "../../hooks/useTeams";
import { usePracticePlanForEvent } from "../../hooks/usePracticePlans";
import { CalendarEventItem, CalendarGameItem, CalendarItem } from "../../hooks/useCalendarItems";
import { toDateTimeInput } from "../../utils/calendar";
import { Button, ConfirmDialog, Modal, ModalBody, ModalFooter } from "../ui";
import { KindBadge } from "./AgendaList";
import { AttachPracticePlan } from "./AttachPracticePlan";
import { EventFields, GameFields } from "./CalendarFormFields";
import { EventFormValues, FormErrors, GameFormValues, hasErrors, validateEvent, validateGame } from "./calendarForms";

interface CalendarItemModalProps {
  item: CalendarItem;
  onClose: () => void;
}

const formatRange = (start: Date, end: Date) =>
  isSameDay(start, end)
    ? `${format(start, "EEEE d MMMM yyyy")} · ${format(start, "p")} – ${format(end, "p")}`
    : `${format(start, "EEE d MMM, p")} – ${format(end, "EEE d MMM yyyy, p")}`;

export const CalendarItemModal = ({ item, onClose }: CalendarItemModalProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteEvent = useDeleteTeamEvent();
  const deleteGame = useDeleteTeamGame();
  const isDeleting = deleteEvent.isPending || deleteGame.isPending;
  const noun = item.kind === "game" ? "match" : "event";

  const handleDelete = async () => {
    try {
      if (item.kind === "game") await deleteGame.mutateAsync(item.id);
      else await deleteEvent.mutateAsync(item.id);
      toast.success(`The ${noun} was deleted.`);
      onClose();
    } catch {
      toast.error(`Couldn't delete the ${noun}. Please try again.`);
      setConfirmDelete(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={isEditing ? `Edit ${noun}` : undefined} size="sm">
      {isEditing ? (
        item.kind === "event" ? (
          <EditEventForm item={item} onDone={onClose} onCancel={() => setIsEditing(false)} />
        ) : (
          <EditGameForm item={item} onDone={onClose} onCancel={() => setIsEditing(false)} />
        )
      ) : (
        <>
          <div className="h-2 rounded-t-xl" style={{ backgroundColor: item.team.color }} />
          <ModalBody className="space-y-4 pt-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-bold text-neutral-900">{item.title}</h2>
              <KindBadge kind={item.kind} />
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <dt className="sr-only">When</dt>
                <Clock className="mt-0.5 h-4 w-4 flex-shrink-0 text-neutral-400" />
                <dd className="text-neutral-700">{formatRange(item.start, item.end)}</dd>
              </div>
              <div className="flex items-start gap-3">
                <dt className="sr-only">Team</dt>
                <Users className="mt-0.5 h-4 w-4 flex-shrink-0 text-neutral-400" />
                <dd>
                  <Link to={`/teams/${item.team.id}`} onClick={onClose} className="font-medium text-primary-700 hover:underline">
                    {item.team.name}
                  </Link>
                </dd>
              </div>
            </dl>
            <ItemExtraDetails item={item} />
            {item.kind === "event" && (
              <PracticePlanLink teamEventId={item.id} teamId={item.team.id} canManage={item.canManage} onNavigate={onClose} />
            )}
          </ModalBody>
          <ModalFooter className="justify-between">
            <div className="flex gap-2">
              {item.canManage && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" className="text-danger-600 hover:bg-danger-50" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </Button>
                </>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </ModalFooter>
        </>
      )}
      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
        title={`Delete ${noun}`}
        message={`Delete "${item.title}"? This can't be undone.`}
        confirmText="Delete"
        isLoading={isDeleting}
      />
    </Modal>
  );
};

const ItemExtraDetails = ({ item }: { item: CalendarItem }) => {
  const { data: eventTypes } = useGetEventsForDropdown();

  if (item.kind === "game") {
    return item.source.result ? (
      <p className="rounded-lg bg-neutral-50 px-4 py-3 text-sm">
        <span className="font-semibold text-neutral-900">Result:</span> {item.source.result}
      </p>
    ) : null;
  }

  const typeName = item.source.event?.name ?? eventTypes?.find((type) => type.id === item.source.eventId)?.name;
  return (
    <>
      {typeName && <p className="text-sm text-neutral-500">{typeName}</p>}
      {item.source.description && <p className="whitespace-pre-line rounded-lg bg-neutral-50 px-4 py-3 text-sm text-neutral-700">{item.source.description}</p>}
    </>
  );
};

interface PracticePlanLinkProps {
  teamEventId: number;
  teamId: number;
  canManage: boolean;
  onNavigate: () => void;
}

const PracticePlanLink = ({ teamEventId, teamId, canManage, onNavigate }: PracticePlanLinkProps) => {
  const { data: plan } = usePracticePlanForEvent(teamEventId);
  if (plan === null && canManage) return <AttachPracticePlan teamEventId={teamEventId} teamId={teamId} onDone={onNavigate} />;
  if (!plan) return null;

  return (
    <Link
      to={`/teams/${teamId}/practices/${plan.id}`}
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-lg border border-primary-200 bg-primary-50 px-4 py-3 text-sm hover:bg-primary-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
    >
      <ClipboardList className="h-5 w-5 flex-shrink-0 text-primary-700" />
      <span className="min-w-0">
        <span className="block font-semibold text-primary-800">View practice plan</span>
        <span className="block truncate text-primary-700">
          {plan.items.length} {plan.items.length === 1 ? "block" : "blocks"} · {plan.items.reduce((sum, block) => sum + block.minutes, 0)} min
        </span>
      </span>
    </Link>
  );
};

interface EditFormProps<T> {
  item: T;
  onDone: () => void;
  onCancel: () => void;
}

const EditEventForm = ({ item, onDone, onCancel }: EditFormProps<CalendarEventItem>) => {
  const { data: eventTypes } = useGetEventsForDropdown();
  const editEvent = useEditTeamEvent();
  const [errors, setErrors] = useState<FormErrors<EventFormValues>>({});
  const [values, setValues] = useState<EventFormValues>({
    title: item.source.title,
    description: item.source.description ?? "",
    start: toDateTimeInput(item.source.start),
    end: toDateTimeInput(item.source.end),
    eventTypeId: String(item.source.eventId ?? ""),
    teamId: String(item.source.teamId),
  });

  const save = async () => {
    const nextErrors = validateEvent(values);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    try {
      await editEvent.mutateAsync({
        id: item.id,
        data: {
          title: values.title.trim(),
          description: values.description,
          start: values.start,
          end: values.end,
          eventId: Number(values.eventTypeId),
          teamId: Number(values.teamId),
        },
      });
      toast.success("Event updated.");
      onDone();
    } catch {
      toast.error("Couldn't save the event. Please try again.");
    }
  };

  return (
    <EditFormFrame isSaving={editEvent.isPending} onSave={save} onCancel={onCancel}>
      <EventFields values={values} errors={errors} onChange={setValues} teams={[item.team]} eventTypes={eventTypes ?? []} showTeamPicker={false} />
    </EditFormFrame>
  );
};

const EditGameForm = ({ item, onDone, onCancel }: EditFormProps<CalendarGameItem>) => {
  const { data: allTeams } = useTeams();
  const editGame = useEditTeamGame();
  const [errors, setErrors] = useState<FormErrors<GameFormValues>>({});
  const [values, setValues] = useState<GameFormValues>({
    start: toDateTimeInput(item.source.start),
    end: toDateTimeInput(item.source.end),
    homeTeamId: String(item.source.homeTeamId),
    awayTeamId: String(item.source.awayTeamId ?? ""),
    message: "",
    result: item.source.result ?? "",
  });

  const save = async () => {
    const nextErrors = validateGame(values, false);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    try {
      await editGame.mutateAsync({
        id: item.id,
        data: {
          start: values.start,
          end: values.end,
          homeTeamId: item.source.homeTeamId,
          awayTeamId: item.source.awayTeamId,
          result: values.result,
        },
      });
      toast.success("Match updated.");
      onDone();
    } catch {
      toast.error("Couldn't save the match. Please try again.");
    }
  };

  return (
    <EditFormFrame isSaving={editGame.isPending} onSave={save} onCancel={onCancel}>
      <GameFields values={values} errors={errors} onChange={setValues} mode="edit" myTeams={[item.team]} allTeams={allTeams ?? []} />
    </EditFormFrame>
  );
};

interface EditFormFrameProps {
  isSaving: boolean;
  onSave: () => Promise<void>;
  onCancel: () => void;
  children: React.ReactNode;
}

const EditFormFrame = ({ isSaving, onSave, onCancel, children }: EditFormFrameProps) => (
  <form
    noValidate
    onSubmit={(e) => {
      e.preventDefault();
      void onSave();
    }}
  >
    <ModalBody>{children}</ModalBody>
    <ModalFooter>
      <Button type="button" variant="ghost" onClick={onCancel} disabled={isSaving}>
        Back
      </Button>
      <Button type="submit" loading={isSaving}>
        Save changes
      </Button>
    </ModalFooter>
  </form>
);
