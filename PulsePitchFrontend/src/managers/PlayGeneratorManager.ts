import axios from 'axios';
import { PlayersInFormationDTO } from '../types';

const PLAY_GENERATOR_URL = `${import.meta.env.VITE_AI_SERVICE_URL ?? 'http://localhost:8000'}/generate_play`;
const GENERATION_TIMEOUT_MS = 6 * 60 * 1000;

export interface PlayAction {
  type: 'move' | 'pass' | 'dribble' | 'shot';
  player_id: number;
  target_player_id?: number | null;
  x?: number | null;
  y?: number | null;
  pass_kind?: 'pass' | 'cross' | 'cut_back' | 'through_ball' | null;
}

export interface PlayStep {
  duration_ms: number;
  description: string;
  support_runs: string;
  actions: PlayAction[];
  ball_holder_after: number | null;
}

export interface PlayScript {
  name: string;
  description: string;
  ball_start_player_id: number;
  steps: PlayStep[];
}

export interface ZoneTarget {
  kind: 'zone' | 'beyond' | 'near' | 'goal_side_of' | 'press' | 'between' | 'behind_line';
  zone: string | null;
  relative_to_id: number | null;
  second_player_id: number | null;
}

export interface ZoneBall {
  action: 'hold' | 'dribble' | 'pass' | 'cross' | 'cut_back' | 'through_ball' | 'shot';
  to: ZoneTarget | null;
  pass_to: number | null;
}

export interface ZoneRun {
  player_id: number;
  to: ZoneTarget;
}

export interface ZoneStep {
  duration_ms: number;
  description: string;
  plan: string;
  ball: ZoneBall;
  runs: ZoneRun[];
}

export interface ZonePlay {
  name: string;
  description: string;
  opening: string;
  ball_start_player_id: number;
  steps: ZoneStep[];
}

export interface GeneratePlayRequest {
  idea: string;
  players: PlayersInFormationDTO[];
  previous_plan?: ZonePlay;
  feedback?: string;
}

export interface GeneratePlayResponse {
  script: PlayScript;
  plan: ZonePlay;
  attempts: number;
  defense_attempts: number;
  auto_filled: string[];
  understood: string[];
  ball_path_from_idea: boolean;
}

export interface PlayGeneratorErrorDetail {
  message: string;
  problems?: string[];
}

export const generatePlay = async (request: GeneratePlayRequest): Promise<GeneratePlayResponse> => {
  const { data } = await axios.post<GeneratePlayResponse>(PLAY_GENERATOR_URL, request, {
    timeout: GENERATION_TIMEOUT_MS,
  });
  return data;
};
