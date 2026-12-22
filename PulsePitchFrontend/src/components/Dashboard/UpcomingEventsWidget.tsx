import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, format, isSameDay, isToday, startOfDay } from "date-fns";
import { Trophy } from "lucide-react";
import { CalendarFilterState, CalendarItem, useCalendarItems } from "../../hooks/useCalendarItems";
import { UserProfileDTO } from "../../types";
import { nextFreeRange } from "../../utils/calendar";
import { getPreferredTeamId } from "../../utils/teamMembership";
import { Button, Card } from "../ui";
import { CalendarItemModal } from "../Calendar/CalendarItemModal";
import { CreateCalendarItemModal } from "../Calendar/CreateCalendarItemModal";

interface UpcomingEventsWidgetProps {
  loggedInUser: UserProfileDTO;
  refreshLoggedInUser: () => Promise<void>;
}

const DAYS_SHOWN = 7;
const NO_FILTERS: CalendarFilterState = { teamIds: new Set(), kind: "all" };

export const UpcomingEventsWidget = ({ loggedInUser }: UpcomingEventsWidgetProps) => {
  const navigate = useNavigate();
  const { teams, items, isLoading } = useCalendarItems(loggedInUser, NO_FILTERS);
  const staffTeams = useMemo(() => teams.filter((team) => team.isStaff), [teams]);
  const [showCreate, setShowCreate] = useState(false);
  const [openItemKey, setOpenItemKey] = useState<string | null>(null);

  const days = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: DAYS_SHOWN }, (_, offset) => {
      const day = addDays(today, offset);
      return { day, items: items.filter((item) => isSameDay(item.start, day)) };
    });
  }, [items]);

  const openItem = openItemKey ? items.find((item) => item.key === openItemKey) : undefined;
  const preferredTeamId = getPreferredTeamId(loggedInUser);
  const initialTeamId = staffTeams.some((team) => team.id === preferredTeamId) ? preferredTeamId : staffTeams[0]?.id;

  return (
    <>
      <Card className="bg-surface p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-900">This week</h2>
          <div className="flex gap-2">
            {staffTeams.length > 0 && (
              <Button size="sm" onClick={() => setShowCreate(true)}>
                New
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => navigate("/calendar")}>
              Open calendar
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7" role="status" aria-label="Loading this week">
            {Array.from({ length: DAYS_SHOWN }, (_, index) => (
              <div key={index} className="h-[100px] animate-pulse rounded-lg bg-neutral-100" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
            {days.map(({ day, items: dayItems }) => (
              <DayColumn key={day.toISOString()} day={day} items={dayItems} onOpen={(item) => setOpenItemKey(item.key)} />
            ))}
          </div>
        )}
      </Card>

      {showCreate && (
        <CreateCalendarItemModal
          userId={loggedInUser.id}
          staffTeams={staffTeams}
          initialTeamId={initialTeamId}
          initialRange={nextFreeRange()}
          onClose={() => setShowCreate(false)}
        />
      )}
      {openItem && <CalendarItemModal key={openItem.key} item={openItem} onClose={() => setOpenItemKey(null)} />}
    </>
  );
};

interface DayColumnProps {
  day: Date;
  items: CalendarItem[];
  onOpen: (item: CalendarItem) => void;
}

const DayColumn = ({ day, items, onOpen }: DayColumnProps) => {
  const today = isToday(day);
  return (
    <div className={`min-h-[100px] rounded-lg border p-3 ${today ? "border-primary-200 bg-primary-50" : "border-neutral-200 bg-neutral-50"}`}>
      <div className="mb-2 text-center">
        <div className={`text-xs font-medium uppercase tracking-wide ${today ? "text-primary-600" : "text-neutral-500"}`}>{format(day, "EEE")}</div>
        <div className={`mt-1 text-2xl font-bold ${today ? "text-primary-700" : "text-neutral-900"}`}>{format(day, "d")}</div>
      </div>
      <div className="space-y-1">
        {items.length === 0 ? (
          <div className="flex justify-center py-2">
            <div className="h-1 w-1 rounded-full bg-neutral-300" />
          </div>
        ) : (
          items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onOpen(item)}
              title={item.title}
              className="w-full rounded px-2 py-1.5 text-left text-xs font-medium text-white transition-opacity hover:opacity-80"
              style={{ backgroundColor: item.team.color }}
            >
              <span className="flex items-center gap-1">
                {item.kind === "game" && <Trophy className="h-3 w-3 flex-shrink-0" />}
                {format(item.start, "p")}
              </span>
              <span className="block truncate">{item.title}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
