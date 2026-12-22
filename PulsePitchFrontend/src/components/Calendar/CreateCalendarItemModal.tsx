import { FormEvent, useState } from "react";
import { toast } from "react-toastify";
import { CalendarClock, Trophy } from "lucide-react";
import { useCreateTeamEvent, useGetEventsForDropdown } from "../../hooks/useEvents";
import { useCreateTeamGame } from "../../hooks/UseGames";
import { useCreateMatchRequest } from "../../hooks/useMatchRequest";
import { useTeams } from "../../hooks/useTeams";
import { CalendarKind, CalendarTeam } from "../../hooks/useCalendarItems";
import { TimeRange } from "../../utils/calendar";
import { Button, Modal, ModalBody, ModalFooter } from "../ui";
import { EventFields, GameFields } from "./CalendarFormFields";
import { EventFormValues, FormErrors, GameFormValues, hasErrors, validateEvent, validateGame } from "./calendarForms";

interface CreateCalendarItemModalProps {
  userId: number;
  staffTeams: CalendarTeam[];
  initialTeamId?: number;
  initialRange: TimeRange;
  onClose: () => void;
}

const KIND_OPTIONS = [
  { key: "event" as const, label: "Event", icon: CalendarClock },
  { key: "game" as const, label: "Match", icon: Trophy },
];

export const CreateCalendarItemModal = ({ userId, staffTeams, initialTeamId, initialRange, onClose }: CreateCalendarItemModalProps) => {
  const defaultTeamId = String(initialTeamId ?? staffTeams[0]?.id ?? "");
  const [kind, setKind] = useState<CalendarKind>("event");
  const [eventValues, setEventValues] = useState<EventFormValues>({
    title: "",
    description: "",
    eventTypeId: "",
    teamId: defaultTeamId,
    ...initialRange,
  });
  const [gameValues, setGameValues] = useState<GameFormValues>({
    homeTeamId: defaultTeamId,
    awayTeamId: "",
    message: "",
    result: "",
    ...initialRange,
  });
  const [eventErrors, setEventErrors] = useState<FormErrors<EventFormValues>>({});
  const [gameErrors, setGameErrors] = useState<FormErrors<GameFormValues>>({});

  const { data: eventTypes } = useGetEventsForDropdown();
  const { data: allTeams } = useTeams();
  const createEvent = useCreateTeamEvent();
  const createGame = useCreateTeamGame();
  const createMatchRequest = useCreateMatchRequest();
  const isSaving = createEvent.isPending || createGame.isPending || createMatchRequest.isPending;

  const switchKind = (nextKind: CalendarKind) => {
    if (nextKind === "game") setGameValues((values) => ({ ...values, start: eventValues.start, end: eventValues.end }));
    else setEventValues((values) => ({ ...values, start: gameValues.start, end: gameValues.end }));
    setKind(nextKind);
  };

  const saveEvent = async () => {
    const errors = validateEvent(eventValues);
    setEventErrors(errors);
    if (hasErrors(errors)) return;
    try {
      await createEvent.mutateAsync({
        title: eventValues.title.trim(),
        description: eventValues.description,
        start: eventValues.start,
        end: eventValues.end,
        eventId: Number(eventValues.eventTypeId),
        teamId: Number(eventValues.teamId),
      });
      toast.success("Event added to the calendar.");
      onClose();
    } catch {
      toast.error("Couldn't add the event. Please try again.");
    }
  };

  const saveGame = async () => {
    const errors = validateGame(gameValues, true);
    setGameErrors(errors);
    if (hasErrors(errors)) return;
    const homeTeamId = Number(gameValues.homeTeamId);
    const awayTeamId = Number(gameValues.awayTeamId);
    try {
      await Promise.all([
        createMatchRequest.mutateAsync({
          proposedDate: gameValues.start,
          message: gameValues.message,
          homeTeamId,
          awayTeamId,
          senderId: userId,
          recieverId: "",
          status: "pending",
        }),
        createGame.mutateAsync({ start: gameValues.start, end: gameValues.end, homeTeamId, awayTeamId, result: "" }),
      ]);
      const opponent = allTeams?.find((team) => team.id === awayTeamId)?.name ?? "the other team";
      toast.success(`Match request sent to ${opponent}.`);
      onClose();
    } catch {
      toast.error("Couldn't create the match. Please try again.");
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (kind === "event") void saveEvent();
    else void saveGame();
  };

  return (
    <Modal isOpen onClose={onClose} title="Add to calendar" size="sm">
      <form onSubmit={handleSubmit} noValidate>
        <ModalBody className="space-y-5">
          <div role="radiogroup" aria-label="What are you adding?" className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
            {KIND_OPTIONS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={kind === key}
                onClick={() => switchKind(key)}
                className={`flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium transition-colors ${
                  kind === key ? "bg-surface text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          {kind === "event" ? (
            <EventFields
              values={eventValues}
              errors={eventErrors}
              onChange={setEventValues}
              teams={staffTeams}
              eventTypes={eventTypes ?? []}
              showTeamPicker
            />
          ) : (
            <GameFields values={gameValues} errors={gameErrors} onChange={setGameValues} mode="create" myTeams={staffTeams} allTeams={allTeams ?? []} />
          )}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" loading={isSaving}>
            {kind === "event" ? "Add event" : "Send match request"}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
};
