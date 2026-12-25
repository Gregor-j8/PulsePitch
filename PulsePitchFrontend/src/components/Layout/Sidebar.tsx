import { NavLink, useMatch, useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Goal,
  Inbox,
  LayoutDashboard,
  Dumbbell,
  LogOut,
  LucideIcon,
  Search,
  Settings,
  Shield,
  Users,
  Video,
  X,
} from "lucide-react";
import { useTeams } from "../../hooks/useTeams";
import { AppRole } from "../../constants/roles";
import { UserProfileDTO } from "../../types";
import { getActiveMemberships, getPreferredTeamId, getTeamRole, isTeamManager } from "../../utils/teamMembership";
import { Avatar } from "../ui";
import { ThemeToggle } from "./ThemeToggle";

interface SidebarProps {
  loggedInUser: UserProfileDTO;
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
}

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const SidebarLink = ({ item, onClick }: { item: NavItem; onClick: () => void }) => (
  <NavLink
    to={item.to}
    end={item.end}
    onClick={onClick}
    className={({ isActive }) =>
      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        isActive
          ? "bg-primary-600 text-white shadow-sm"
          : "text-sidebar-text hover:bg-sidebar-hover hover:text-white"
      }`
    }
  >
    <item.icon className="h-5 w-5 flex-shrink-0" />
    {item.label}
  </NavLink>
);

const SectionLabel = ({ children }: { children: string }) => (
  <p className="mb-2 mt-6 px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-muted">{children}</p>
);

export const Sidebar = ({ loggedInUser, isOpen, onClose, onLogout }: SidebarProps) => {
  const navigate = useNavigate();
  const teamRouteMatch = useMatch("/teams/:teamId/*");
  const { data: allTeams } = useTeams();

  const memberships = getActiveMemberships(loggedInUser);
  const urlTeamId = Number(teamRouteMatch?.params.teamId);
  const selectedTeamId = memberships.some((m) => m.teamId === urlTeamId) ? urlTeamId : getPreferredTeamId(loggedInUser);
  const selectedTeamRole = getTeamRole(loggedInUser, selectedTeamId);
  const isCoach = loggedInUser.roles.includes(AppRole.Coach);
  const teamName = (teamId: number) => allTeams?.find((team) => team.id === teamId)?.name ?? `Team ${teamId}`;

  const mainItems: NavItem[] = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/calendar", label: "Calendar", icon: CalendarDays },
    { to: "/inbox", label: "Inbox", icon: Inbox },
    { to: "/teams", label: "Find a Team", icon: Search, end: true },
  ];

  const teamBase = `/teams/${selectedTeamId}`;
  const teamItems: NavItem[] = selectedTeamId
    ? [
        { to: teamBase, label: "Overview", icon: Shield, end: true },
        { to: `${teamBase}/roster`, label: "Roster", icon: Users },
        { to: `${teamBase}/tactics`, label: "Tactics", icon: ClipboardList },
        { to: `${teamBase}/drills`, label: "Drills", icon: Dumbbell },
        { to: `${teamBase}/practices`, label: "Practice Plans", icon: CalendarCheck },
        ...(isTeamManager(selectedTeamRole) ? [{ to: `${teamBase}/settings`, label: "Settings", icon: Settings }] : []),
      ]
    : [];

  const handleTeamSwitch = (newTeamId: number) => {
    const currentSection = teamRouteMatch?.params["*"];
    navigate(currentSection ? `/teams/${newTeamId}/${currentSection}` : `/teams/${newTeamId}`);
    onClose();
  };

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-5">
          <NavLink to="/" onClick={onClose} className="flex items-center gap-2 text-lg font-bold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600">
              <Goal className="h-5 w-5" />
            </span>
            PulsePitch
          </NavLink>
          <button onClick={onClose} className="text-sidebar-text hover:text-white lg:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
          {mainItems.map((item) => (
            <SidebarLink key={item.to} item={item} onClick={onClose} />
          ))}

          <SectionLabel>Team</SectionLabel>
          {memberships.length > 0 && selectedTeamId ? (
            <>
              <label htmlFor="team-switcher" className="sr-only">
                Current team
              </label>
              <select
                id="team-switcher"
                value={selectedTeamId}
                onChange={(e) => handleTeamSwitch(Number(e.target.value))}
                className="mb-2 w-full rounded-lg border border-sidebar-border bg-sidebar-hover px-3 py-2 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {memberships.map((membership) => (
                  <option key={membership.teamId} value={membership.teamId}>
                    {teamName(membership.teamId)}
                  </option>
                ))}
              </select>
              {teamItems.map((item) => (
                <SidebarLink key={item.to} item={item} onClick={onClose} />
              ))}
            </>
          ) : (
            <p className="px-3 text-sm text-sidebar-muted">
              You're not on a team yet.{" "}
              <NavLink to="/teams" onClick={onClose} className="font-medium text-primary-400 hover:text-primary-300">
                Find one
              </NavLink>
            </p>
          )}

          {isCoach && (
            <>
              <SectionLabel>Tools</SectionLabel>
              <SidebarLink item={{ to: "/video", label: "Video Analysis", icon: Video }} onClick={onClose} />
            </>
          )}
        </nav>

        <div className="space-y-2 border-t border-sidebar-border p-3">
          <ThemeToggle />
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <NavLink
              to={`/profile/${loggedInUser.id}`}
              onClick={onClose}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:opacity-90"
            >
              <Avatar firstName={loggedInUser.firstName} lastName={loggedInUser.lastName} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {loggedInUser.firstName} {loggedInUser.lastName}
                </p>
                <p className="truncate text-xs text-sidebar-muted">View profile</p>
              </div>
            </NavLink>
            <button
              onClick={onLogout}
              className="rounded-lg p-2 text-sidebar-text hover:bg-sidebar-hover hover:text-white"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
