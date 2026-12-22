export interface DrillDTO {
  id: number;
  title: string;
  category: string;
  description: string;
  setup: string;
  coachingPoints: string;
  minPlayers: number;
  maxPlayers: number | null;
  durationMinutes: number;
  equipment: string;
  videoUrl: string | null;
  teamId: number | null;
  isStarter: boolean;
}

export interface UpsertDrillDTO {
  title: string;
  category: string;
  description: string;
  setup: string;
  coachingPoints: string;
  minPlayers: number;
  maxPlayers: number | null;
  durationMinutes: number;
  equipment: string;
  videoUrl: string | null;
  teamId: number;
}

export interface DrillFilters {
  teamId?: number;
  category?: string;
  search?: string;
}
