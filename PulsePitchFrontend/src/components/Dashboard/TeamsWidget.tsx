import { useNavigate } from "react-router-dom";
import { useTeams } from "../../hooks/useTeams";
import { useGetPlayersFromTeam } from "../../hooks/usePlayerTeams";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui";
import { Clock, Shield, Users } from "lucide-react";
import { TeamMembershipDTO, UserProfileDTO } from "../../types";
import { MembershipStatus } from "../../constants/roles";
import { getAllMemberships, isActiveMembership } from "../../utils/teamMembership";

interface TeamsWidgetProps {
  loggedInUser: UserProfileDTO;
}

interface TeamRowProps {
  membership: TeamMembershipDTO;
  teamName: string;
  onOpen: (teamId: number) => void;
}

const TeamRow = ({ membership, teamName, onOpen }: TeamRowProps) => {
  const isActive = isActiveMembership(membership);
  const { data: roster } = useGetPlayersFromTeam(isActive ? membership.teamId : undefined);
  const memberCount = (roster ?? []).filter(isActiveMembership).length;

  const content = (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center flex-shrink-0">
          <Shield className="w-5 h-5 text-primary-700" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-neutral-900 text-sm truncate">{teamName}</h3>
          <p className="text-xs text-neutral-500">{membership.role}</p>
        </div>
      </div>
      {isActive ? (
        <div className="flex items-center gap-1 text-neutral-500 text-sm flex-shrink-0 ml-2">
          <Users className="w-4 h-4" />
          <span>{memberCount}</span>
        </div>
      ) : (
        <span className="ml-2 flex flex-shrink-0 items-center gap-1 rounded-full bg-accent-100 px-2 py-0.5 text-xs font-medium text-accent-700">
          <Clock className="h-3 w-3" />
          Pending
        </span>
      )}
    </div>
  );

  if (!isActive) {
    return <div className="w-full p-3 rounded-lg border border-dashed border-neutral-300 opacity-80">{content}</div>;
  }

  return (
    <button
      className="w-full text-left p-3 rounded-lg border border-neutral-200 hover:border-primary-300 hover:bg-primary-50/40 transition-colors"
      onClick={() => onOpen(membership.teamId)}
    >
      {content}
    </button>
  );
};

export const TeamsWidget = ({ loggedInUser }: TeamsWidgetProps) => {
  const navigate = useNavigate();
  const { data: allTeams, isLoading } = useTeams();
  const memberships = getAllMemberships(loggedInUser).filter(
    (membership) => membership.status !== MembershipStatus.Rejected
  );
  const teamName = (teamId: number) => allTeams?.find((team) => team.id === teamId)?.name ?? `Team ${teamId}`;

  return (
    <Card className="p-6 h-[500px] flex flex-col">
      <div className="mb-6 flex justify-between items-center flex-shrink-0">
        <h2 className="text-lg font-semibold text-neutral-900">My Teams</h2>
        <Button variant="ghost" size="sm" onClick={() => navigate("/teams")}>
          Find a team
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1 text-neutral-500 text-sm">Loading...</div>
      ) : memberships.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState
            icon={Shield}
            title="No Teams"
            description="Join a team to get started."
            actionLabel="Find a team"
            onAction={() => navigate("/teams")}
          />
        </div>
      ) : (
        <div className="space-y-2 overflow-y-auto flex-1">
          {memberships.map((membership) => (
            <TeamRow
              key={membership.id}
              membership={membership}
              teamName={teamName(membership.teamId)}
              onOpen={(teamId) => navigate(`/teams/${teamId}`)}
            />
          ))}
        </div>
      )}
    </Card>
  );
};
