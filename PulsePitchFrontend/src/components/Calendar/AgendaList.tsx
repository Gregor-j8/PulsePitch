import { format, isToday, isTomorrow } from "date-fns";
import { CalendarClock, Trophy } from "lucide-react";
import { CalendarItem } from "../../hooks/useCalendarItems";

interface AgendaListProps {
  items: CalendarItem[];
  onOpen: (item: CalendarItem) => void;
  emptyMessage: string;
}

const dayLabel = (day: Date) => {
  if (isToday(day)) return `Today · ${format(day, "EEEE d MMMM")}`;
  if (isTomorrow(day)) return `Tomorrow · ${format(day, "EEEE d MMMM")}`;
  return format(day, "EEEE d MMMM");
};

const groupByDay = (items: CalendarItem[]) => {
  const groups = new Map<string, { day: Date; items: CalendarItem[] }>();
  for (const item of items) {
    const key = format(item.start, "yyyy-MM-dd");
    const group = groups.get(key) ?? { day: item.start, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
};

export const AgendaList = ({ items, onOpen, emptyMessage }: AgendaListProps) => {
  if (items.length === 0) {
    return <p className="py-16 text-center text-sm text-neutral-500">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-6">
      {groupByDay(items).map(({ day, items: dayItems }) => (
        <section key={day.toISOString()}>
          <h3 className={`mb-2 text-sm font-semibold ${isToday(day) ? "text-primary-700" : "text-neutral-500"}`}>{dayLabel(day)}</h3>
          <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-surface">
            {dayItems.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-neutral-50"
                >
                  <span className="w-24 flex-shrink-0 text-sm text-neutral-600">
                    {format(item.start, "p")}
                    <span className="block text-xs text-neutral-400">{format(item.end, "p")}</span>
                  </span>
                  <span className="h-10 w-1 flex-shrink-0 rounded-full" style={{ backgroundColor: item.team.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-neutral-900">{item.title}</span>
                    <span className="block truncate text-sm text-neutral-500">{item.team.name}</span>
                  </span>
                  <KindBadge kind={item.kind} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export const KindBadge = ({ kind }: { kind: CalendarItem["kind"] }) => (
  <span
    className={`flex flex-shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
      kind === "game" ? "bg-accent-100 text-accent-700" : "bg-primary-50 text-primary-700"
    }`}
  >
    {kind === "game" ? <Trophy className="h-3 w-3" /> : <CalendarClock className="h-3 w-3" />}
    {kind === "game" ? "Match" : "Event"}
  </span>
);
