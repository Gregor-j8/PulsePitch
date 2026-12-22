export const AppRole = {
  Player: "Player",
  Coach: "Coach",
  Admin: "Admin",
} as const;

export const TeamRole = {
  Manager: "Manager",
  Coach: "Coach",
  Player: "Player",
} as const;

export const MembershipStatus = {
  Pending: "pending",
  Accepted: "accepted",
  Rejected: "rejected",
} as const;

export const TEAM_ROLE_OPTIONS = [TeamRole.Player, TeamRole.Coach, TeamRole.Manager].map((role) => ({
  value: role,
  label: role,
}));
