import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { DateSelectArg, EventClickArg, EventContentArg } from "@fullcalendar/core";
import { addMonths, addWeeks, endOfMonth, endOfWeek, format, isSameMonth, max, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { CalendarDays, Plus, Trophy } from "lucide-react";
import { CalendarFilterState, CalendarItem, useCalendarItems } from "../../hooks/useCalendarItems";
import { UserProfileDTO } from "../../types";
import { getPreferredTeamId } from "../../utils/teamMembership";
import { TimeRange, defaultRangeFor, nextFreeRange, toDateTimeInput } from "../../utils/calendar";
import { Button, Card, EmptyState, PageHeader } from "../ui";
import { LoadingSpinner } from "../LoadingPage";
import { AgendaList } from "./AgendaList";
import { CalendarFilters } from "./CalendarFilters";
import { CalendarToolbar, CalendarView } from "./CalendarToolbar";
import { CalendarItemModal } from "./CalendarItemModal";
import { CreateCalendarItemModal } from "./CreateCalendarItemModal";

interface MyCalendarProps {
  loggedInUser: UserProfileDTO;
}

type OpenPanel = { type: "create"; range: TimeRange } | { type: "details"; itemKey: string } | null;

const FULLCALENDAR_VIEW: Record<Exclude<CalendarView, "agenda">, string> = {
  month: "dayGridMonth",
  week: "timeGridWeek",
};

const SMALL_SCREEN_QUERY = "(max-width: 767px)";

const initialView = (): CalendarView => (window.matchMedia(SMALL_SCREEN_QUERY).matches ? "agenda" : "month");

const viewTitle = (view: CalendarView, anchor: Date) => {
  if (view !== "week") return format(anchor, "MMMM yyyy");
  const weekStart = startOfWeek(anchor);
  const weekEnd = endOfWeek(anchor);
  return isSameMonth(weekStart, weekEnd)
    ? `${format(weekStart, "d")} – ${format(weekEnd, "d MMMM yyyy")}`
    : `${format(weekStart, "d MMM")} – ${format(weekEnd, "d MMM yyyy")}`;
};

const renderEventContent = (arg: EventContentArg) => (
  <div className="flex min-w-0 items-center gap-1 overflow-hidden px-1">
    {arg.event.extendedProps.kind === "game" && <Trophy className="h-3 w-3 flex-shrink-0" />}
    {!arg.event.allDay && arg.timeText && <span className="flex-shrink-0 opacity-80">{arg.timeText}</span>}
    <span className="truncate font-medium">{arg.event.title}</span>
  </div>
);

export default function MyCalendar({ loggedInUser }: MyCalendarProps) {
  const calendarRef = useRef<FullCalendar>(null);
  const [view, setView] = useState<CalendarView>(initialView);
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [filters, setFilters] = useState<CalendarFilterState>({ teamIds: new Set(), kind: "all" });
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);

  const { teams, items, hasAnyItems, isLoading } = useCalendarItems(loggedInUser, filters);
  const staffTeams = useMemo(() => teams.filter((team) => team.isStaff), [teams]);
  const canCreate = staffTeams.length > 0;

  useEffect(() => {
    if (view === "agenda") return;
    calendarRef.current?.getApi().changeView(FULLCALENDAR_VIEW[view], anchorDate);
  }, [view, anchorDate]);

  const step = (direction: 1 | -1) =>
    setAnchorDate((date) => (view === "week" ? addWeeks(date, direction) : addMonths(date, direction)));

  const createTeamId = useMemo(() => {
    const isStaffOn = (teamId?: number) => staffTeams.some((team) => team.id === teamId);
    const [onlyFilteredTeam] = filters.teamIds.size === 1 ? [...filters.teamIds] : [];
    if (isStaffOn(onlyFilteredTeam)) return onlyFilteredTeam;
    const preferred = getPreferredTeamId(loggedInUser);
    return isStaffOn(preferred) ? preferred : staffTeams[0]?.id;
  }, [filters.teamIds, staffTeams, loggedInUser]);

  const agendaItems = useMemo(() => {
    const monthStart = startOfMonth(anchorDate);
    const from = isSameMonth(anchorDate, new Date()) ? max([monthStart, startOfDay(new Date())]) : monthStart;
    const to = endOfMonth(anchorDate);
    return items.filter((item) => item.end >= from && item.start <= to);
  }, [items, anchorDate]);

  const calendarEvents = useMemo(
    () =>
      items.map((item) => ({
        id: item.key,
        title: item.title,
        start: item.start,
        end: item.end,
        backgroundColor: item.team.color,
        borderColor: item.team.color,
        extendedProps: { kind: item.kind },
      })),
    [items]
  );

  const openDetails = (item: CalendarItem) => setOpenPanel({ type: "details", itemKey: item.key });

  const handleSelect = (selection: DateSelectArg) => {
    selection.view.calendar.unselect();
    const range = selection.allDay
      ? defaultRangeFor(selection.start, true)
      : { start: toDateTimeInput(selection.start), end: toDateTimeInput(selection.end) };
    setOpenPanel({ type: "create", range });
  };

  const handleEventClick = (click: EventClickArg) => {
    setOpenPanel({ type: "details", itemKey: click.event.id });
  };

  const openItem = openPanel?.type === "details" ? items.find((item) => item.key === openPanel.itemKey) : undefined;

  if (teams.length === 0) {
    return (
      <>
        <PageHeader title="Calendar" subtitle="Training, events and matches for all your teams" icon={CalendarDays} />
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="Join a team to see its schedule"
            description="Events and matches from your teams show up here."
          />
          <div className="pb-8 text-center">
            <Link to="/teams" className="font-medium text-primary-700 hover:underline">
              Find a team
            </Link>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Calendar"
        subtitle="Training, events and matches for all your teams"
        icon={CalendarDays}
        actions={
          canCreate && (
            <Button size="sm" onClick={() => setOpenPanel({ type: "create", range: nextFreeRange() })}>
              <Plus className="mr-1 h-4 w-4" />
              New
            </Button>
          )
        }
      />

      <div className="space-y-4">
        <CalendarToolbar
          title={viewTitle(view, anchorDate)}
          view={view}
          onViewChange={setView}
          onPrevious={() => step(-1)}
          onNext={() => step(1)}
          onToday={() => setAnchorDate(new Date())}
        />
        <CalendarFilters teams={teams} filters={filters} onChange={setFilters} />

        {!isLoading && !hasAnyItems && (
          <p className="rounded-lg border border-dashed border-neutral-300 bg-surface px-4 py-3 text-sm text-neutral-600">
            {canCreate
              ? "Nothing scheduled yet. Click any day, or the New button, to add an event or match."
              : "Nothing scheduled for your teams yet."}
          </p>
        )}

        <Card className="overflow-hidden p-2 sm:p-4">
          {isLoading ? (
            <LoadingSpinner label="Loading calendar..." />
          ) : view === "agenda" ? (
            <AgendaList items={agendaItems} onOpen={openDetails} emptyMessage={`Nothing scheduled for ${format(anchorDate, "MMMM")}.`} />
          ) : (
            <FullCalendar
              ref={calendarRef}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView={FULLCALENDAR_VIEW[view]}
              initialDate={anchorDate}
              headerToolbar={false}
              events={calendarEvents}
              eventContent={renderEventContent}
              eventClick={handleEventClick}
              eventDisplay="block"
              selectable={canCreate}
              select={handleSelect}
              editable={false}
              dayMaxEvents={3}
              nowIndicator
              scrollTime="08:00:00"
              height={view === "week" ? 720 : "auto"}
            />
          )}
        </Card>
      </div>

      {openPanel?.type === "create" && (
        <CreateCalendarItemModal
          userId={loggedInUser.id}
          staffTeams={staffTeams}
          initialTeamId={createTeamId}
          initialRange={openPanel.range}
          onClose={() => setOpenPanel(null)}
        />
      )}
      {openItem && <CalendarItemModal key={openItem.key} item={openItem} onClose={() => setOpenPanel(null)} />}
    </>
  );
}
