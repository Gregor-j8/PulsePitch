import { FormEvent, useState } from "react";
import { toast } from "react-toastify";
import { CalendarClock, Trophy } from "lucide-react";
import { useCreateTeamEvent, useGetEventsForDropdown } from "../../hooks/useEvents";
import { useCreateTeamGame } from "../../hooks/UseGames";
import { useCreateMatchRequest, useDeleteMatchRequest } from "../../hooks/useMatchRequest";
import { MatchRequestDTO } from "../../types";
import { getApiErrorMessage } from "../../utils/apiError";
import { useTeams } from "../../hooks/useTeams";
import { CalendarKind, CalendarTeam } from "../../hooks/useCalendarItems";
import { TimeRange } from "../../utils/calendar";
import { Button, Modal, ModalBody, ModalFooter, SegmentedControl, SegmentedOption } from "../ui";
import { EventFields, GameFields } from "./CalendarFormFields";
import { EventFormValues, FormErrors, GameFormValues, hasErrors, validateEvent, validateGame } from "./calendarForms";

interface CreateCalendarItemModalProps {
  userId: number;
  staffTeams: CalendarTeam[];
  initialTeamId?: number;
  initialRange: TimeRange;
  onClose: () => void;
}

const KIND_OPTIONS: SegmentedOption<CalendarKind>[] = [
  { key: "event", label: "Event", icon: CalendarClock },
  { key: "game", label: "Match", icon: Trophy },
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
  const deleteMatchRequest = useDeleteMatchRequest();
  const isSaving = createEvent.isPending || createGame.isPending || createMatchRequest.isPending || deleteMatchRequest.isPending;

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
    const opponent = allTeams?.find((team) => team.id === awayTeamId)?.name ?? "the other team";

    let request: MatchRequestDTO;
    try {
      request = await createMatchRequest.mutateAsync({
        proposedDate: gameValues.start,
        message: gameValues.message,
        homeTeamId,
        awayTeamId,
        senderId: userId,
        recieverId: "",
        status: "pending",
      });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't send the match request. Please try again."));
      return;
    }

    try {
      await createGame.mutateAsync({ start: gameValues.start, end: gameValues.end, homeTeamId, awayTeamId, result: "" });
    } catch {
      try {
        await deleteMatchRequest.mutateAsync(request.id);
        toast.error("Couldn't add the match to the calendar, so the request was withdrawn. Please try again.");
      } catch {
        toast.error(`The request to ${opponent} was sent, but the match couldn't be added to the calendar. Withdraw it from the Inbox before trying again.`);
      }
      return;
    }

    toast.success(`Match request sent to ${opponent}. It goes on the calendar once they accept.`);
    onClose();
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
          <SegmentedControl options={KIND_OPTIONS} value={kind} onChange={switchKind} ariaLabel="What are you adding?" fullWidth />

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
