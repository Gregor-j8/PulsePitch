import { CalendarTeam } from "../../hooks/useCalendarItems";
import { EventsDTO, TeamDTO } from "../../types";
import { Input, Select, Textarea } from "../ui";
import { EventFormValues, FormErrors, GameFormValues } from "./calendarForms";

interface TimeFieldsProps {
  start: string;
  end: string;
  errors: { start?: string; end?: string };
  onChange: (field: "start" | "end", value: string) => void;
}

const TimeFields = ({ start, end, errors, onChange }: TimeFieldsProps) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    <Input label="Starts" type="datetime-local" value={start} error={errors.start} onChange={(e) => onChange("start", e.target.value)} />
    <Input label="Ends" type="datetime-local" value={end} error={errors.end} onChange={(e) => onChange("end", e.target.value)} />
  </div>
);

interface TeamPickerProps {
  label: string;
  teams: CalendarTeam[];
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

const TeamPicker = ({ label, teams, value, error, onChange }: TeamPickerProps) => {
  const [onlyTeam] = teams;
  if (teams.length === 1 && onlyTeam) {
    return (
      <div>
        <p className="mb-1 block text-sm font-medium text-neutral-700">{label}</p>
        <p className="flex h-[42px] items-center gap-2 text-sm font-semibold text-neutral-900">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: onlyTeam.color }} />
          {onlyTeam.name}
        </p>
      </div>
    );
  }
  return (
    <Select
      label={label}
      value={value}
      error={error}
      onChange={(e) => onChange(e.target.value)}
      options={[{ value: "", label: "Choose a team" }, ...teams.map((team) => ({ value: team.id, label: team.name }))]}
    />
  );
};

interface EventFieldsProps {
  values: EventFormValues;
  errors: FormErrors<EventFormValues>;
  onChange: (values: EventFormValues) => void;
  teams: CalendarTeam[];
  eventTypes: EventsDTO[];
  showTeamPicker: boolean;
}

export const EventFields = ({ values, errors, onChange, teams, eventTypes, showTeamPicker }: EventFieldsProps) => {
  const set = (field: keyof EventFormValues, value: string) => onChange({ ...values, [field]: value });
  return (
    <div className="space-y-4">
      <Input label="Title" placeholder="e.g. Tuesday training" value={values.title} error={errors.title} onChange={(e) => set("title", e.target.value)} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          label="Type"
          value={values.eventTypeId}
          error={errors.eventTypeId}
          onChange={(e) => set("eventTypeId", e.target.value)}
          options={[{ value: "", label: "Choose a type" }, ...eventTypes.map((type) => ({ value: type.id, label: type.name }))]}
        />
        {showTeamPicker && <TeamPicker label="Team" teams={teams} value={values.teamId} error={errors.teamId} onChange={(value) => set("teamId", value)} />}
      </div>
      <TimeFields start={values.start} end={values.end} errors={errors} onChange={set} />
      <Textarea label="Details (optional)" rows={3} value={values.description} onChange={(e) => set("description", e.target.value)} />
    </div>
  );
};

interface GameFieldsProps {
  values: GameFormValues;
  errors: FormErrors<GameFormValues>;
  onChange: (values: GameFormValues) => void;
  mode: "create" | "edit";
  myTeams: CalendarTeam[];
  allTeams: TeamDTO[];
}

export const GameFields = ({ values, errors, onChange, mode, myTeams, allTeams }: GameFieldsProps) => {
  const set = (field: keyof GameFormValues, value: string) => onChange({ ...values, [field]: value });
  const opponents = allTeams.filter((team) => String(team.id) !== values.homeTeamId);

  return (
    <div className="space-y-4">
      {mode === "create" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TeamPicker label="Your team" teams={myTeams} value={values.homeTeamId} error={errors.homeTeamId} onChange={(value) => set("homeTeamId", value)} />
          <Select
            label="Opponent"
            value={values.awayTeamId}
            error={errors.awayTeamId}
            onChange={(e) => set("awayTeamId", e.target.value)}
            options={[{ value: "", label: "Choose an opponent" }, ...opponents.map((team) => ({ value: team.id, label: team.name }))]}
          />
        </div>
      )}
      <TimeFields start={values.start} end={values.end} errors={errors} onChange={set} />
      {mode === "create" ? (
        <Textarea
          label="Message to opponent (optional)"
          rows={3}
          value={values.message}
          onChange={(e) => set("message", e.target.value)}
        />
      ) : (
        <Input label="Result" placeholder="e.g. 2-1" value={values.result} onChange={(e) => set("result", e.target.value)} />
      )}
    </div>
  );
};
