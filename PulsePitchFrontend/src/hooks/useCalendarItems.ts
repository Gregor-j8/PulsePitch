import { useMemo } from "react";
import { useTeamEvents } from "./useEvents";
import { useTeamGames } from "./UseGames";
import { useTeams } from "./useTeams";
import { TeamEventDTO, TeamGameDTO, UserProfileDTO } from "../types";
import { getActiveMemberships, isTeamStaff } from "../utils/teamMembership";
import { getTeamColor } from "../utils/calendar";

export type CalendarKind = "event" | "game";
export type KindFilter = "all" | CalendarKind;

export interface CalendarTeam {
  id: number;
  name: string;
  color: string;
  isStaff: boolean;
}

interface CalendarItemBase {
  key: string;
  id: number;
  title: string;
  start: Date;
  end: Date;
  team: CalendarTeam;
  canManage: boolean;
}

export interface CalendarEventItem extends CalendarItemBase {
  kind: "event";
  source: TeamEventDTO;
}

export interface CalendarGameItem extends CalendarItemBase {
  kind: "game";
  source: TeamGameDTO;
}

export type CalendarItem = CalendarEventItem | CalendarGameItem;

export interface CalendarFilterState {
  teamIds: Set<number>;
  kind: KindFilter;
}

export const useCalendarItems = (user: UserProfileDTO, filters: CalendarFilterState) => {
  const { data: allTeams } = useTeams();

  const teams = useMemo<CalendarTeam[]>(
    () =>
      getActiveMemberships(user).map((membership) => ({
        id: membership.teamId,
        name: allTeams?.find((team) => team.id === membership.teamId)?.name ?? "Unknown team",
        color: getTeamColor(membership.teamId),
        isStaff: isTeamStaff(membership.role),
      })),
    [user, allTeams]
  );

  const teamIds = useMemo(() => teams.map((team) => team.id), [teams]);
  const { data: events, isLoading: eventsLoading } = useTeamEvents(user.id);
  const { data: games, isLoading: gamesLoading } = useTeamGames(false, teamIds);

  const allItems = useMemo<CalendarItem[]>(() => {
    const teamById = new Map(teams.map((team) => [team.id, team]));

    const eventItems = (events ?? []).flatMap<CalendarItem>((event) => {
      const team = teamById.get(event.teamId);
      if (!team) return [];
      return [{
        kind: "event",
        key: `event-${event.id}`,
        id: event.id,
        title: event.title,
        start: new Date(event.start),
        end: new Date(event.end),
        team,
        canManage: team.isStaff,
        source: event,
      }];
    });

    const gameItems = (games ?? []).flatMap<CalendarItem>((game) => {
      const myTeams = [game.homeTeamId, game.awayTeamId].flatMap((id) => {
        const team = id === undefined ? undefined : teamById.get(id);
        return team ? [team] : [];
      });
      const [primaryTeam] = myTeams;
      if (!primaryTeam) return [];
      return [{
        kind: "game",
        key: `game-${game.id}`,
        id: game.id,
        title: `${game.homeTeam?.name ?? "Home"} vs ${game.awayTeam?.name ?? "TBD"}`,
        start: new Date(game.start),
        end: new Date(game.end),
        team: primaryTeam,
        canManage: myTeams.some((team) => team.isStaff),
        source: game,
      }];
    });

    return [...eventItems, ...gameItems].sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [events, games, teams]);

  const items = useMemo(
    () =>
      allItems.filter((item) => {
        if (filters.kind !== "all" && item.kind !== filters.kind) return false;
        if (filters.teamIds.size === 0) return true;
        if (item.kind === "game") {
          return [item.source.homeTeamId, item.source.awayTeamId].some((id) => id !== undefined && filters.teamIds.has(id));
        }
        return filters.teamIds.has(item.team.id);
      }),
    [allItems, filters]
  );

  return {
    teams,
    items,
    hasAnyItems: allItems.length > 0,
    isLoading: eventsLoading || (teamIds.length > 0 && gamesLoading),
  };
};
