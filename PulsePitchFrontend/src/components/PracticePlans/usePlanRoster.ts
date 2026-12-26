import { useMemo } from "react";
import { useGetPlayersFromTeam } from "../../hooks/usePlayerTeams";
import { TeamRole } from "../../constants/roles";
import { isActiveMembership } from "../../utils/teamMembership";
import { getFullName } from "../../utils/personName";

export interface RosterPlayer {
  id: number;
  name: string;
}

export interface PlanRoster {
  players: RosterPlayer[];
  isLoaded: boolean;
  isActiveMember: (playerId: number) => boolean;
  nameOf: (playerId: number) => string;
}

export const usePlanRoster = (teamId: number): PlanRoster => {
  const { data: memberships, isSuccess } = useGetPlayersFromTeam(teamId);

  return useMemo(() => {
    const activeMembers = (memberships ?? []).filter(isActiveMembership);
    const names = new Map(activeMembers.map((member) => [member.playerId, getFullName(member.player, "Unknown player")]));
    const players = activeMembers
      .filter((member) => (member.role || TeamRole.Player) === TeamRole.Player)
      .map((member) => ({ id: member.playerId, name: names.get(member.playerId) ?? "Unknown player" }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      players,
      isLoaded: isSuccess,
      isActiveMember: (playerId: number) => names.has(playerId),
      nameOf: (playerId: number) => names.get(playerId) ?? "Former player",
    };
  }, [memberships, isSuccess]);
};
