import type { LngLat } from './types';

export type AnswerFormat = 'map' | 'text';

export interface MixedQuestion {
  id: string;
  categoryId: number;
  format: AnswerFormat;
  prompt: string;
  hint: string;
  imageUrl?: string;
  imageAlt?: string;
  highlight?: string[];
}

export interface MixedGame {
  id: string;
  questions: MixedQuestion[];
}

export type MixedAnswerInput =
  | { kind: 'map'; point: LngLat }
  | { kind: 'text'; text: string };

export interface CheckMixedAnswer {
  gameId: string;
  questionId: string;
  answer: MixedAnswerInput;
}

export interface MixedAnswerFeedback {
  correctness: 'yes' | 'partially' | 'no';
  points: number;
  isFinal: boolean;
  correctName: string | null;
  correctLocation: LngLat | null;
  distanceKm: number | null;
  fact: string | null;
}

export interface MixedGameRound {
  questionId: string;
  prompt: string;
  correctName: string;
  submittedAnswer: string | null;
  isCorrect: boolean;
  points: number;
}

export interface MixedGameResult {
  totalPoints: number;
  correctAnswers: number;
  rounds: MixedGameRound[];
}
