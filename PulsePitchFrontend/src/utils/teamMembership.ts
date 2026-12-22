import { MembershipStatus, TeamRole } from "../constants/roles";
import { TeamMembershipDTO, UserProfileDTO } from "../types";
import { readStorage, writeStorage } from "./storage";

export const getAllMemberships = (user: UserProfileDTO | null | undefined): TeamMembershipDTO[] =>
  user?.teams ?? [];

export const isActiveMembership = (membership: { status?: string | null }): boolean =>
  !membership.status || membership.status === MembershipStatus.Accepted;

export const getActiveMemberships = (user: UserProfileDTO | null | undefined): TeamMembershipDTO[] =>
  getAllMemberships(user).filter(isActiveMembership);

export const getTeamRole = (user: UserProfileDTO | null | undefined, teamId: number | undefined): string | undefined =>
  getActiveMemberships(user).find((membership) => membership.teamId === teamId)?.role;

export const isTeamStaff = (role: string | undefined): boolean =>
  role === TeamRole.Manager || role === TeamRole.Coach;

export const isTeamManager = (role: string | undefined): boolean => role === TeamRole.Manager;

const LAST_TEAM_STORAGE_KEY = "pulsepitch.lastTeamId";

export const rememberTeam = (teamId: number): void => {
  writeStorage(LAST_TEAM_STORAGE_KEY, String(teamId));
};

export const getPreferredTeamId = (user: UserProfileDTO | null | undefined): number | undefined => {
  const activeMemberships = getActiveMemberships(user);
  const storedTeamId = Number(readStorage(LAST_TEAM_STORAGE_KEY));
  return (
    activeMemberships.find((membership) => membership.teamId === storedTeamId)?.teamId ??
    activeMemberships[0]?.teamId
  );
};
