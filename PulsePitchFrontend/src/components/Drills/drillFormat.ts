import { DrillDTO } from "../../types/drills";

export const formatPlayers = (drill: Pick<DrillDTO, "minPlayers" | "maxPlayers">) => {
  if (drill.maxPlayers == null) return `${drill.minPlayers}+ players`;
  if (drill.maxPlayers === drill.minPlayers) return `${drill.minPlayers} players`;
  return `${drill.minPlayers}-${drill.maxPlayers} players`;
};
