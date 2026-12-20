import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Clock, Settings, UserCog } from "lucide-react";
import { useGetPlayersFromTeam } from "../../hooks/usePlayerTeams";
import { usePendingJoinRequests } from "../../hooks/useTeams";
import { isActiveMembership } from "../../utils/teamMembership";
import { useCurrentTeam } from "../../hooks/useCurrentTeam";
import { LoadingSpinner } from "../LoadingPage";
import { PageHeader, TabItem, Tabs } from "../ui";
import { TeamSettings } from "./TeamSettings";
import { PendingJoinRequests } from "./PendingJoinRequests";
import { TeamStaffManagement } from "./TeamStaffManagement";

type SettingsSection = "general" | "staff" | "requests";

export const TeamSettingsPage = () => {
  const { teamId, team, isManager } = useCurrentTeam();
  const [activeSection, setActiveSection] = useState<SettingsSection>("general");
  const { data: pendingRequests } = usePendingJoinRequests(isManager ? teamId : undefined);
  const { data: roster } = useGetPlayersFromTeam(isManager ? teamId : undefined);

  if (!isManager) {
    return <Navigate to={`/teams/${teamId}`} replace />;
  }

  const sections: TabItem<SettingsSection>[] = [
    { key: "general", label: "General", icon: Settings },
    { key: "staff", label: "Staff", icon: UserCog },
    { key: "requests", label: "Join requests", icon: Clock, badge: pendingRequests?.length ?? 0 },
  ];

  return (
    <>
      <PageHeader eyebrow={team?.name} title="Team settings" subtitle="Visibility, join code, staff and requests" icon={Settings}>
        <Tabs items={sections} activeKey={activeSection} onChange={setActiveSection} ariaLabel="Settings sections" />
      </PageHeader>

      {activeSection === "general" && (team ? <TeamSettings team={team} /> : <LoadingSpinner />)}
      {activeSection === "staff" && (
        <TeamStaffManagement
          teamId={teamId}
          teamMembers={(roster ?? []).filter(isActiveMembership)}
          availableUsers={[]}
        />
      )}
      {activeSection === "requests" && <PendingJoinRequests teamId={teamId} />}
    </>
  );
};
