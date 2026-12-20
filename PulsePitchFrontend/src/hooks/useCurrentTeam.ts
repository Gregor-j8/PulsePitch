import { useOutletContext } from "react-router-dom";
import { TeamDTO, UserProfileDTO } from "../types";

export interface CurrentTeamContext {
  loggedInUser: UserProfileDTO;
  refreshLoggedInUser: () => Promise<void>;
  teamId: number;
  team: TeamDTO | undefined;
  role: string;
  isStaff: boolean;
  isManager: boolean;
}

export const useCurrentTeam = (): CurrentTeamContext => useOutletContext<CurrentTeamContext>();
