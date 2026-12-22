import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Settings, Trash2, Users } from "lucide-react";
import { useGetPlayersFromTeam } from "../../hooks/usePlayerTeams";
import { useRemoveTeamMember } from "../../hooks/useTeams";
import { TeamRole } from "../../constants/roles";
import { PlayerTeamDTO } from "../../types";
import { isActiveMembership } from "../../utils/teamMembership";
import { getFullName } from "../../utils/personName";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import { LoadingSpinner } from "../LoadingPage";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, PageHeader } from "../ui";

const ROSTER_GROUPS = [
  { role: TeamRole.Manager, title: "Managers" },
  { role: TeamRole.Coach, title: "Coaches" },
  { role: TeamRole.Player, title: "Players" },
];

const memberName = (member: PlayerTeamDTO) => getFullName(member.player, "Unknown member");

export const TeamRoster = () => {
  const navigate = useNavigate();
  const { loggedInUser, teamId, team, isManager } = useCurrentTeam();
  const { data: roster, isLoading } = useGetPlayersFromTeam(teamId);
  const removeMember = useRemoveTeamMember(teamId);
  const [memberToRemove, setMemberToRemove] = useState<PlayerTeamDTO | null>(null);

  const activeMembers = (roster ?? []).filter(isActiveMembership);
  const groups = ROSTER_GROUPS.map((group) => ({
    ...group,
    members: activeMembers.filter((member) => (member.role || TeamRole.Player) === group.role),
  }));

  const confirmRemove = () => {
    if (!memberToRemove) return;
    const name = memberName(memberToRemove);
    removeMember.mutate(memberToRemove.playerId, {
      onSuccess: () => toast.success(`${name} was removed from the team.`),
      onError: () => toast.error(`Couldn't remove ${name}. Please try again.`),
    });
    setMemberToRemove(null);
  };

  return (
    <>
      <PageHeader
        eyebrow={team?.name}
        title="Roster"
        subtitle={`${activeMembers.length} ${activeMembers.length === 1 ? "member" : "members"}`}
        icon={Users}
        actions={
          isManager && (
            <Button variant="outline" size="sm" onClick={() => navigate(`/teams/${teamId}/settings`)}>
              <Settings className="mr-2 h-4 w-4" />
              Manage team
            </Button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner label="Loading roster..." />
      ) : activeMembers.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No members yet"
            description="Share the team's join code, or make the team public so players can request to join."
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {groups
            .filter((group) => group.members.length > 0)
            .map((group) => (
              <section key={group.role}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-neutral-500">
                  {group.title}
                  <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs text-neutral-700">
                    {group.members.length}
                  </span>
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.members.map((member) => {
                    const isRemovingThisMember = removeMember.isPending && removeMember.variables === member.playerId;
                    return (
                      <Card key={member.id} className="flex items-center gap-3 p-4">
                        <Avatar firstName={member.player?.firstName} lastName={member.player?.lastName} />
                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/profile/${member.playerId}`}
                            className="block truncate font-semibold text-neutral-900 hover:text-primary-700"
                          >
                            {memberName(member)}
                          </Link>
                          <p className="text-xs text-neutral-500">{member.role || TeamRole.Player}</p>
                        </div>
                        {isManager && member.playerId !== loggedInUser.id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setMemberToRemove(member)}
                            loading={isRemovingThisMember}
                            aria-label={`Remove ${memberName(member)}`}
                            title="Remove from team"
                            className="text-danger-600 hover:bg-danger-50"
                          >
                            {!isRemovingThisMember && <Trash2 className="h-4 w-4" />}
                          </Button>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={confirmRemove}
        title="Remove member from team"
        message={`Are you sure you want to remove ${memberToRemove ? memberName(memberToRemove) : ""} from this team?`}
        confirmText="Remove"
      />
    </>
  );
};
