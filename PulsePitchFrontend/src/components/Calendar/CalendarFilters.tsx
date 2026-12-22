import { CalendarFilterState, CalendarTeam, KindFilter } from "../../hooks/useCalendarItems";

const KIND_OPTIONS: { key: KindFilter; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "event", label: "Events" },
  { key: "game", label: "Matches" },
];

interface CalendarFiltersProps {
  teams: CalendarTeam[];
  filters: CalendarFilterState;
  onChange: (filters: CalendarFilterState) => void;
}

const chipBase = "flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium transition-colors";

export const CalendarFilters = ({ teams, filters, onChange }: CalendarFiltersProps) => {
  const toggleTeam = (teamId: number) => {
    const teamIds = new Set(filters.teamIds);
    if (teamIds.has(teamId)) {
      teamIds.delete(teamId);
    } else {
      teamIds.add(teamId);
    }
    onChange({ ...filters, teamIds });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {teams.length > 1 && (
        <>
          <button
            type="button"
            aria-pressed={filters.teamIds.size === 0}
            onClick={() => onChange({ ...filters, teamIds: new Set() })}
            className={`${chipBase} ${
              filters.teamIds.size === 0
                ? "border-neutral-900 bg-neutral-900 text-surface"
                : "border-neutral-200 bg-surface text-neutral-700 hover:border-neutral-300"
            }`}
          >
            All teams
          </button>
          {teams.map((team) => {
            const isSelected = filters.teamIds.has(team.id);
            return (
              <button
                key={team.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleTeam(team.id)}
                className={`${chipBase} ${
                  isSelected ? "border-neutral-900 bg-neutral-50 text-neutral-900" : "border-neutral-200 bg-surface text-neutral-700 hover:border-neutral-300"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: team.color }} />
                {team.name}
              </button>
            );
          })}
          <span className="mx-1 hidden h-5 w-px bg-neutral-200 sm:block" />
        </>
      )}

      <div role="radiogroup" aria-label="Show" className="flex gap-1">
        {KIND_OPTIONS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={filters.kind === key}
            onClick={() => onChange({ ...filters, kind: key })}
            className={`${chipBase} ${
              filters.kind === key
                ? "border-primary-600 bg-primary-50 text-primary-800"
                : "border-neutral-200 bg-surface text-neutral-600 hover:border-neutral-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
