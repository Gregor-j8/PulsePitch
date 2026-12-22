import { ChevronLeft, ChevronRight } from "lucide-react";

export type CalendarView = "month" | "week" | "agenda";

const VIEW_OPTIONS: { key: CalendarView; label: string }[] = [
  { key: "month", label: "Month" },
  { key: "week", label: "Week" },
  { key: "agenda", label: "Agenda" },
];

interface CalendarToolbarProps {
  title: string;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}

const iconButton =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-surface text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900";

export const CalendarToolbar = ({ title, view, onViewChange, onPrevious, onNext, onToday }: CalendarToolbarProps) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-2">
      <button type="button" onClick={onPrevious} className={iconButton} aria-label="Previous">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onToday}
        className="h-9 rounded-lg border border-neutral-200 bg-surface px-3 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
      >
        Today
      </button>
      <button type="button" onClick={onNext} className={iconButton} aria-label="Next">
        <ChevronRight className="h-4 w-4" />
      </button>
      <h2 className="ml-2 text-lg font-semibold text-neutral-900" aria-live="polite">
        {title}
      </h2>
    </div>

    <div role="radiogroup" aria-label="Calendar view" className="flex gap-1 rounded-lg bg-neutral-100 p-1">
      {VIEW_OPTIONS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={view === key}
          onClick={() => onViewChange(key)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            view === key ? "bg-surface text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  </div>
);
