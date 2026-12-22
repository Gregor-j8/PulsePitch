import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Search, Trash2, UserPlus } from "lucide-react";
import { useAddTeamMember, useRemoveTeamMember, useUpdateTeamMemberRole } from "../../hooks/useTeams";
import { MIN_USER_SEARCH_LENGTH, useUserSearch } from "../../hooks/useUserProfile";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { TEAM_ROLE_OPTIONS, TeamRole } from "../../constants/roles";
import { PlayerTeamDTO } from "../../types";
import type { UserProfileSummaryDTO } from "../../types/dtos";
import { getFullName } from "../../utils/personName";
import { getApiErrorMessage } from "../../utils/apiError";
import { isActiveMembership } from "../../utils/teamMembership";
import { Avatar, Button, Card, ConfirmDialog, Select } from "../ui";

interface TeamStaffManagementProps {
  teamId: number;
  roster: PlayerTeamDTO[];
  currentUserId: number;
}

const SEARCH_RESULT_LIMIT = 6;
const SEARCH_DEBOUNCE_MS = 250;
const ROLE_ORDER: string[] = [TeamRole.Manager, TeamRole.Coach, TeamRole.Player];

const fullName = (person?: { firstName?: string; lastName?: string } | null) => getFullName(person, "Unknown member");


export const TeamStaffManagement = ({ teamId, roster, currentUserId }: TeamStaffManagementProps) => {
  const addMember = useAddTeamMember(teamId);
  const updateRole = useUpdateTeamMemberRole(teamId);
  const removeMember = useRemoveTeamMember(teamId);

  const [search, setSearch] = useState("");
  const [userToAdd, setUserToAdd] = useState<UserProfileSummaryDTO | null>(null);
  const [roleToAdd, setRoleToAdd] = useState<string>(TeamRole.Player);
  const [memberToRemove, setMemberToRemove] = useState<PlayerTeamDTO | null>(null);

  const members = useMemo(
    () =>
      roster
        .filter(isActiveMembership)
        .sort(
          (a, b) =>
            ROLE_ORDER.indexOf(a.role || TeamRole.Player) - ROLE_ORDER.indexOf(b.role || TeamRole.Player) ||
            fullName(a.player).localeCompare(fullName(b.player))
        ),
    [roster]
  );

  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const { data: matches, isFetching: isSearching } = useUserSearch(debouncedSearch);
  const searchResults = useMemo(() => {
    const onTeam = new Set(roster.map((membership) => membership.playerId));
    return (matches ?? []).filter((user) => !onTeam.has(user.id)).slice(0, SEARCH_RESULT_LIMIT);
  }, [matches, roster]);
  const searchTooShort = search.trim().length < MIN_USER_SEARCH_LENGTH;

  const handleAdd = async () => {
    if (!userToAdd) return;
    try {
      await addMember.mutateAsync({ userProfileId: userToAdd.id, role: roleToAdd });
      toast.success(`${fullName(userToAdd)} added as ${roleToAdd.toLowerCase()}.`);
      setUserToAdd(null);
      setSearch("");
      setRoleToAdd(TeamRole.Player);
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Couldn't add ${fullName(userToAdd)}.`));
    }
  };

  const handleRoleChange = async (member: PlayerTeamDTO, role: string) => {
    try {
      await updateRole.mutateAsync({ userProfileId: member.playerId, role });
      toast.success(`${fullName(member.player)} is now a ${role.toLowerCase()}.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Couldn't change ${fullName(member.player)}'s role.`));
    }
  };

  const handleRemove = async () => {
    if (!memberToRemove) return;
    const name = fullName(memberToRemove.player);
    try {
      await removeMember.mutateAsync(memberToRemove.playerId);
      toast.success(`${name} was removed from the team.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Couldn't remove ${name}.`));
    } finally {
      setMemberToRemove(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <Card className="p-6 lg:col-span-3">
        <h3 className="text-lg font-semibold text-neutral-900">Members and roles</h3>
        <p className="mb-4 text-sm text-neutral-500">Managers can change settings and the roster. Coaches can edit tactics and the calendar.</p>
        <ul className="divide-y divide-neutral-100">
          {members.map((member) => {
            const isSelf = member.playerId === currentUserId;
            const isUpdating = updateRole.isPending && updateRole.variables?.userProfileId === member.playerId;
            return (
              <li key={member.id} className="flex items-center gap-3 py-3">
                <Avatar firstName={member.player?.firstName} lastName={member.player?.lastName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-neutral-900">
                    {fullName(member.player)}
                    {isSelf && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">You</span>}
                  </p>
                </div>
                <div className="w-32">
                  <Select
                    aria-label={`Role for ${fullName(member.player)}`}
                    value={member.role || TeamRole.Player}
                    disabled={isSelf || isUpdating}
                    onChange={(e) => void handleRoleChange(member, e.target.value)}
                    options={TEAM_ROLE_OPTIONS}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isSelf}
                  title={isSelf ? "You can't remove yourself" : "Remove from team"}
                  aria-label={`Remove ${fullName(member.player)}`}
                  className="text-danger-600 hover:bg-danger-50"
                  onClick={() => setMemberToRemove(member)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="h-fit p-6 lg:col-span-2">
        <h3 className="text-lg font-semibold text-neutral-900">Add someone</h3>
        <p className="mb-4 text-sm text-neutral-500">Find an existing PulsePitch user by name and add them to the team.</p>

        {userToAdd ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-neutral-200 p-3">
              <Avatar firstName={userToAdd.firstName} lastName={userToAdd.lastName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-neutral-900">{fullName(userToAdd)}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setUserToAdd(null)}>
                Change
              </Button>
            </div>
            <Select label="Role" value={roleToAdd} onChange={(e) => setRoleToAdd(e.target.value)} options={TEAM_ROLE_OPTIONS} />
            <Button fullWidth onClick={() => void handleAdd()} loading={addMember.isPending}>
              <UserPlus className="mr-2 h-4 w-4" />
              Add to team
            </Button>
          </div>
        ) : (
          <>
            <label className="relative block">
              <span className="sr-only">Search people</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name"
                className="w-full rounded-lg border border-neutral-300 bg-surface py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              />
            </label>
            {search.trim() && (
              <ul className="mt-2 divide-y divide-neutral-100 rounded-lg border border-neutral-200">
                {searchTooShort ? (
                  <li className="px-3 py-4 text-center text-sm text-neutral-500">Type at least {MIN_USER_SEARCH_LENGTH} letters.</li>
                ) : isSearching && searchResults.length === 0 ? (
                  <li className="px-3 py-4 text-center text-sm text-neutral-500">Searching...</li>
                ) : searchResults.length === 0 ? (
                  <li className="px-3 py-4 text-center text-sm text-neutral-500">No one found who isn't already on the team.</li>
                ) : (
                  searchResults.map((user) => (
                    <li key={user.id}>
                      <button
                        type="button"
                        onClick={() => setUserToAdd(user)}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-neutral-50"
                      >
                        <Avatar firstName={user.firstName} lastName={user.lastName} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-900">{fullName(user)}</span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}
          </>
        )}
      </Card>

      <ConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={() => void handleRemove()}
        title="Remove member"
        message={`Remove ${memberToRemove ? fullName(memberToRemove.player) : ""} from the team?`}
        confirmText="Remove"
        isLoading={removeMember.isPending}
      />
    </div>
  );
};
