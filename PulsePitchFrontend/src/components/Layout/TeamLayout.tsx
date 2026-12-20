import { useEffect } from "react";
import { Navigate, Outlet, useParams } from "react-router-dom";
import { useTeam } from "../../hooks/useTeams";
import { UserProfileDTO } from "../../types";
import { CurrentTeamContext } from "../../hooks/useCurrentTeam";
import { getTeamRole, isTeamManager, isTeamStaff, rememberTeam } from "../../utils/teamMembership";

interface TeamLayoutProps {
  loggedInUser: UserProfileDTO;
  refreshLoggedInUser: () => Promise<void>;
}

export const TeamLayout = ({ loggedInUser, refreshLoggedInUser }: TeamLayoutProps) => {
  const { teamId: teamIdParam } = useParams<{ teamId: string }>();
  const teamId = Number(teamIdParam);
  const role = getTeamRole(loggedInUser, teamId);
  const { data: team } = useTeam(role ? teamId : undefined);

  useEffect(() => {
    if (role) rememberTeam(teamId);
  }, [role, teamId]);

  if (!role) {
    return <Navigate to="/teams" replace />;
  }

  const context: CurrentTeamContext = {
    loggedInUser,
    refreshLoggedInUser,
    teamId,
    team,
    role,
    isStaff: isTeamStaff(role),
    isManager: isTeamManager(role),
  };

  return <Outlet context={context} />;
};
