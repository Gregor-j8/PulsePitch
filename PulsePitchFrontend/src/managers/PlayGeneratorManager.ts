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
}

export interface PlayStep {
  duration_ms: number;
  description: string;
  actions: PlayAction[];
}

export interface PlayScript {
  name: string;
  description: string;
  ball_start_player_id: number;
  steps: PlayStep[];
}

export interface GeneratePlayRequest {
  idea: string;
  players: PlayersInFormationDTO[];
  previous_script?: PlayScript;
  feedback?: string;
}

export interface GeneratePlayResponse {
  script: PlayScript;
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
