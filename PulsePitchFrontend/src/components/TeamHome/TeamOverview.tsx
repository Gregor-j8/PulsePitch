import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Activity, CalendarClock, ClipboardList, Clock, Globe, Lock, Shield, Trophy, UserCog, Users } from "lucide-react";
import { useGetPlayersFromTeam } from "../../hooks/usePlayerTeams";
import { usePendingJoinRequests } from "../../hooks/useTeams";
import { useTeamEvents } from "../../hooks/useEvents";
import { useTeamGames } from "../../hooks/UseGames";
import { useMyActivity } from "../../hooks/useActivity";
import { AppRole, TeamRole } from "../../constants/roles";
import { isActiveMembership, isTeamStaff } from "../../utils/teamMembership";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import { ActivityRow } from "../Dashboard/ActivityWidget";
import { Avatar, Button, Card, PageHeader, StatTile } from "../ui";

interface UpcomingItem {
  key: string;
  title: string;
  start: Date;
  kind: "event" | "game";
}

const UPCOMING_LIMIT = 4;
const ACTIVITY_LIMIT = 5;
const ROSTER_PREVIEW_LIMIT = 8;

export const TeamOverview = () => {
  const navigate = useNavigate();
  const { loggedInUser, teamId, team, role, isManager } = useCurrentTeam();
  const { data: roster } = useGetPlayersFromTeam(teamId);
  const { data: pendingRequests } = usePendingJoinRequests(isManager ? teamId : undefined);
  const { data: events } = useTeamEvents(loggedInUser.id);
  const { data: games } = useTeamGames(false, [teamId]);
  const { data: activity } = useMyActivity();

  const activeMembers = (roster ?? []).filter(isActiveMembership);
  const playerCount = activeMembers.filter((m) => (m.role || TeamRole.Player) === TeamRole.Player).length;
  const staffCount = activeMembers.filter((m) => isTeamStaff(m.role)).length;
  const canOpenTactics = loggedInUser.roles.includes(AppRole.Coach);

  const now = new Date();
  const upcoming: UpcomingItem[] = [
    ...(events ?? [])
      .filter((event) => event.teamId === teamId)
      .map((event) => ({ key: `event-${event.id}`, title: event.title, start: new Date(event.start), kind: "event" as const })),
    ...(games ?? []).map((game) => ({
      key: `game-${game.id}`,
      title: `${game.homeTeam?.name ?? "Home"} vs ${game.awayTeam?.name ?? "TBD"}`,
      start: new Date(game.start),
      kind: "game" as const,
    })),
  ]
    .filter((item) => item.start >= now)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, UPCOMING_LIMIT);

  const teamActivity = (activity ?? []).filter((item) => item.teamId === teamId).slice(0, ACTIVITY_LIMIT);

  return (
    <>
      <PageHeader
        eyebrow="Team overview"
        title={team?.name ?? "Loading team..."}
        subtitle={`You're a ${role.toLowerCase()} on this team`}
        icon={Shield}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate(`/teams/${teamId}/roster`)}>
              <Users className="mr-2 h-4 w-4" />
              Roster
            </Button>
            {canOpenTactics && (
              <Button size="sm" onClick={() => navigate(`/teams/${teamId}/tactics`)}>
                <ClipboardList className="mr-2 h-4 w-4" />
                Tactics
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Players" value={playerCount} icon={Users} />
        <StatTile label="Staff" value={staffCount} icon={UserCog} tone="neutral" hint="Managers and coaches" />
        {isManager ? (
          <StatTile
            label="Join requests"
            value={pendingRequests?.length ?? 0}
            icon={Clock}
            tone="accent"
            hint={
              <Link to={`/teams/${teamId}/settings`} className="font-medium text-primary-700 hover:underline">
                Review requests
              </Link>
            }
          />
        ) : (
          <StatTile label="Upcoming" value={upcoming.length} icon={CalendarClock} tone="accent" hint="Events and games" />
        )}
        <StatTile
          label="Visibility"
          value={team?.isPublic ? "Public" : "Private"}
          icon={team?.isPublic ? Globe : Lock}
          tone="neutral"
          hint={isManager && team?.joinCode ? `Join code: ${team.joinCode}` : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-neutral-900">Coming up</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate("/calendar")}>
              Calendar
            </Button>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">Nothing scheduled for this team yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {upcoming.map((item) => (
                <li key={item.key} className="flex items-center gap-4 py-3">
                  <div className="flex w-14 flex-shrink-0 flex-col items-center rounded-lg bg-neutral-100 py-1.5">
                    <span className="text-xs font-semibold uppercase text-neutral-500">{format(item.start, "MMM")}</span>
                    <span className="text-xl font-bold text-neutral-900">{format(item.start, "d")}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-neutral-900">{item.title}</p>
                    <p className="text-sm text-neutral-500">{format(item.start, "EEEE · p")}</p>
                  </div>
                  <span
                    className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      item.kind === "game" ? "bg-accent-100 text-accent-700" : "bg-primary-50 text-primary-700"
                    }`}
                  >
                    {item.kind === "game" ? <Trophy className="h-3 w-3" /> : <CalendarClock className="h-3 w-3" />}
                    {item.kind === "game" ? "Match" : "Event"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-neutral-900">Squad</h2>
            <Link to={`/teams/${teamId}/roster`} className="text-sm font-medium text-primary-700 hover:underline">
              View all
            </Link>
          </div>
          {activeMembers.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">No members yet.</p>
          ) : (
            <ul className="space-y-3">
              {activeMembers.slice(0, ROSTER_PREVIEW_LIMIT).map((member) => (
                <li key={member.id} className="flex items-center gap-3">
                  <Avatar firstName={member.player?.firstName} lastName={member.player?.lastName} size="sm" />
                  <Link to={`/profile/${member.playerId}`} className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-800 hover:text-primary-700">
                    {member.player?.firstName} {member.player?.lastName}
                  </Link>
                  <span className="text-xs text-neutral-500">{member.role || TeamRole.Player}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6 lg:col-span-5">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <Activity className="h-5 w-5 text-neutral-400" />
            Recent activity
          </h2>
          {teamActivity.length === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-500">No recent activity for this team.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {teamActivity.map((item, index) => (
                <ActivityRow key={`${item.type}-${item.occurredAt}-${index}`} item={item} onOpen={navigate} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
};
