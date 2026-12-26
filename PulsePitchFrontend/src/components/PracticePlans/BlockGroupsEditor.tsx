import { Plus, Shuffle, X } from "lucide-react";
import { Button, Input } from "../ui";
import { PracticePlanGroupDTO } from "../../types/practicePlans";
import { MAX_GROUPS_PER_BLOCK, MAX_GROUP_NAME_LENGTH } from "./planDraft";
import { PlanRoster } from "./usePlanRoster";

interface BlockGroupsEditorProps {
  groups: PracticePlanGroupDTO[];
  roster: PlanRoster;
  blockLabel: string;
  onChange: (groups: PracticePlanGroupDTO[]) => void;
}

const SUGGESTED_NAMES = ["Bibs", "Non-bibs"];
const UNASSIGNED = -1;

const shuffled = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};

export const BlockGroupsEditor = ({ groups, roster, blockLabel, onChange }: BlockGroupsEditorProps) => {
  const groupIndexOf = (playerId: number) => groups.findIndex((group) => group.playerIds.includes(playerId));

  const newGroup = (index: number): PracticePlanGroupDTO => ({ name: SUGGESTED_NAMES[index] ?? `Group ${index + 1}`, playerIds: [] });
  const addGroup = () =>
    onChange(groups.length === 0 ? [newGroup(0), newGroup(1)] : [...groups, newGroup(groups.length)]);
  const renameGroup = (index: number, name: string) =>
    onChange(groups.map((group, i) => (i === index ? { ...group, name } : group)));
  const removeGroup = (index: number) => onChange(groups.filter((_, i) => i !== index));
  const assignPlayer = (playerId: number, targetIndex: number) =>
    onChange(
      groups.map((group, i) => {
        const others = group.playerIds.filter((id) => id !== playerId);
        return { ...group, playerIds: i === targetIndex ? [...others, playerId] : others };
      }),
    );
  const removeFormerPlayers = (index: number) =>
    onChange(groups.map((group, i) => (i === index ? { ...group, playerIds: group.playerIds.filter(roster.isActiveMember) } : group)));
  const splitEvenly = () => {
    const order = shuffled(roster.players);
    onChange(
      groups.map((group, groupIndex) => ({
        ...group,
        playerIds: order.filter((_, playerIndex) => playerIndex % groups.length === groupIndex).map((player) => player.id),
      })),
    );
  };

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-neutral-700">Player groups</legend>

      {groups.length === 0 && <p className="text-xs text-neutral-500">No groups. Split the squad into bibs and non-bibs, then add more groups if you need them.</p>}

      {groups.map((group, index) => {
        const formerPlayerCount = roster.isLoaded ? group.playerIds.filter((id) => !roster.isActiveMember(id)).length : 0;
        return (
          <div key={index} className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Input
                aria-label={`Name of group ${index + 1} in ${blockLabel}`}
                value={group.name}
                maxLength={MAX_GROUP_NAME_LENGTH}
                onChange={(e) => renameGroup(index, e.target.value)}
                className="!py-1 text-sm"
              />
            </div>
            <span className="text-xs text-neutral-500">
              {group.playerIds.length} {group.playerIds.length === 1 ? "player" : "players"}
            </span>
            {formerPlayerCount > 0 && (
              <button type="button" onClick={() => removeFormerPlayers(index)} className="text-xs font-medium text-danger-600 hover:underline">
                Remove {formerPlayerCount} who left the team
              </button>
            )}
            <button
              type="button"
              onClick={() => removeGroup(index)}
              className="rounded p-1 text-neutral-400 hover:text-danger-600"
              aria-label={`Remove group ${group.name || index + 1}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={addGroup} disabled={groups.length >= MAX_GROUPS_PER_BLOCK}>
          <Plus className="mr-1 h-4 w-4" />
          {groups.length === 0 ? "Split into groups" : "Add group"}
        </Button>
        {groups.length >= 2 && roster.players.length > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={splitEvenly}>
            <Shuffle className="mr-1 h-4 w-4" />
            Split players randomly
          </Button>
        )}
      </div>

      {groups.length > 0 &&
        (roster.players.length === 0 ? (
          <p className="text-xs text-neutral-500">{roster.isLoaded ? "No players on the roster yet." : "Loading roster…"}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            {roster.players.map((player) => (
              <li key={player.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-neutral-800">{player.name}</span>
                <select
                  aria-label={`Group for ${player.name} in ${blockLabel}`}
                  value={groupIndexOf(player.id)}
                  onChange={(e) => assignPlayer(player.id, Number(e.target.value))}
                  className="rounded-md border border-neutral-300 bg-surface px-2 py-0.5 text-xs text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value={UNASSIGNED}>No group</option>
                  {groups.map((group, index) => (
                    <option key={index} value={index}>
                      {group.name || `Group ${index + 1}`}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        ))}
    </fieldset>
  );
};
