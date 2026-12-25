import { Navigate, Route, Routes } from "react-router-dom";
import { AuthorizedRoute } from "./auth/AuthorizedRoutes";
import Login from "./auth/Login";
import Register from "./auth/Register";
import VideoUploader from "./SoccerVideo/SoccerVideo";
import MyCalendar from "./Calendar/Calendar";
import { Profile } from "./Profile/Profile";
import { TacticalView } from "./TacticalView/TacticalView";
import { FormationEditorPage } from "./TacticalView/FormationEditorPage";
import { DrillLibrary } from "./Drills/DrillLibrary";
import { PracticePlanList } from "./PracticePlans/PracticePlanList";
import { PracticePlanner } from "./PracticePlans/PracticePlanner";
import { Inbox } from "./Inbox/Inbox";
import { Dashboard } from "./Dashboard";
import { FindTeam } from "./Teams/FindTeam";
import { AppShell } from "./Layout/AppShell";
import { TeamLayout } from "./Layout/TeamLayout";
import { TeamOverview } from "./TeamHome/TeamOverview";
import { TeamRoster } from "./TeamHome/TeamRoster";
import { TeamSettingsPage } from "./TeamHome/TeamSettingsPage";
import { NotFound } from "./NotFound";
import { LoggedInUserProps } from "../types";
import { AppRole } from "../constants/roles";
import { getPreferredTeamId } from "../utils/teamMembership";

const PLAYER_OR_COACH = [AppRole.Player, AppRole.Coach];

export default function ApplicationViews({ loggedInUser, setLoggedInUser, refreshLoggedInUser }: LoggedInUserProps) {
  if (!loggedInUser) {
    return (
      <Routes>
        <Route path="login" element={<Login setLoggedInUser={setLoggedInUser} />} />
        <Route path="register" element={<Register setLoggedInUser={setLoggedInUser} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const preferredTeamId = getPreferredTeamId(loggedInUser);
  const preferredTeamPath = (section: string) => (preferredTeamId ? `/teams/${preferredTeamId}${section}` : "/teams");

  return (
    <Routes>
      <Route path="login" element={<Navigate to="/" replace />} />
      <Route path="register" element={<Navigate to="/" replace />} />

      <Route element={<AppShell loggedInUser={loggedInUser} setLoggedInUser={setLoggedInUser} />}>
        <Route
          index
          element={
            <AuthorizedRoute loggedInUser={loggedInUser} roles={PLAYER_OR_COACH}>
              <Dashboard loggedInUser={loggedInUser} refreshLoggedInUser={refreshLoggedInUser} />
            </AuthorizedRoute>
          }
        />
        <Route
          path="calendar"
          element={
            <AuthorizedRoute loggedInUser={loggedInUser} roles={PLAYER_OR_COACH}>
              <MyCalendar loggedInUser={loggedInUser} />
            </AuthorizedRoute>
          }
        />
        <Route path="inbox" element={<Inbox loggedInUser={loggedInUser} />} />
        <Route path="profile/:id" element={<Profile loggedInUser={loggedInUser} />} />
        <Route
          path="video"
          element={
            <AuthorizedRoute loggedInUser={loggedInUser} roles={[AppRole.Coach]}>
              <VideoUploader />
            </AuthorizedRoute>
          }
        />

        <Route
          path="teams"
          element={<FindTeam loggedInUser={loggedInUser} refreshLoggedInUser={refreshLoggedInUser} />}
        />
        <Route
          path="teams/:teamId"
          element={<TeamLayout loggedInUser={loggedInUser} refreshLoggedInUser={refreshLoggedInUser} />}
        >
          <Route index element={<TeamOverview />} />
          <Route path="roster" element={<TeamRoster />} />
          <Route path="tactics" element={<TacticalView />} />
          <Route path="tactics/:formationId" element={<FormationEditorPage />} />
          <Route path="drills" element={<DrillLibrary />} />
          <Route path="practices" element={<PracticePlanList />} />
          <Route path="practices/new" element={<PracticePlanner />} />
          <Route path="practices/:planId" element={<PracticePlanner />} />
          <Route path="settings" element={<TeamSettingsPage />} />
        </Route>

        <Route path="home" element={<Navigate to="/teams" replace />} />
        <Route path="browse-teams" element={<Navigate to="/teams" replace />} />
        <Route path="team" element={<Navigate to={preferredTeamPath("")} replace />} />
        <Route path="pitch" element={<Navigate to={preferredTeamPath("/tactics")} replace />} />
        <Route path="drills" element={<Navigate to={preferredTeamPath("/drills")} replace />} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
