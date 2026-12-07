import { useReducer } from "react";
import type { QuestionFeedback } from "@meridiani/components";
import { QuestionType, type CountryGuessQuestion, type LngLat, type Question } from "@/api/types";
import type { MixedQuestion } from "@/api/mixedTypes";
import type { GameMapDisplay } from "@meridiani/components";
import { gameText } from "./gameText";

const CATEGORY = {
  landmarks: 4,
  geopolitics: 5,
  pictures: 6,
  rivers: 7,
  mountains: 8,
} as const;

export const GAME_MODES = [
  {
    id: 1,
    kind: "map",
    ...gameText.modes.capitalCities,
    type: QuestionType.CITIES,
    display: { country: true },
  },
  {
    id: 2,
    kind: "map",
    ...gameText.modes.countriesAndRegions,
    type: QuestionType.COUNTRIES,
    display: { city: true },
  },
  {
    id: 3,
    kind: "countryGuess",
    ...gameText.modes.guessCountry,
    display: {},
  },
  {
    id: CATEGORY.landmarks,
    kind: "mixed",
    categoryId: CATEGORY.landmarks,
    ...gameText.modes.historicalLandmarks,
    display: { country: true },
  },
  {
    id: CATEGORY.geopolitics,
    kind: "mixed",
    categoryId: CATEGORY.geopolitics,
    ...gameText.modes.geopolitics,
    display: { country: true },
  },
  {
    id: CATEGORY.pictures,
    kind: "mixed",
    categoryId: CATEGORY.pictures,
    ...gameText.modes.imageRecognition,
    display: { country: true },
  },
  {
    id: CATEGORY.rivers,
    kind: "mixed",
    categoryId: CATEGORY.rivers,
    ...gameText.modes.rivers,
    display: { country: true },
  },
  {
    id: CATEGORY.mountains,
    kind: "mixed",
    categoryId: CATEGORY.mountains,
    ...gameText.modes.mountains,
    display: { country: true },
  },
  {
    id: 9,
    kind: "map",
    ...gameText.modes.majorCities,
    type: QuestionType.MAJOR_CITIES,
    display: { country: true },
  },
  {
    id: 10,
    kind: "map",
    ...gameText.modes.landforms,
    type: QuestionType.LANDFORMS,
    display: { country: true },
  },
  {
    id: 11,
    kind: "map",
    ...gameText.modes.seas,
    type: QuestionType.SEAS,
    display: { country: true },
  },
  {
    id: 12,
    kind: "map",
    ...gameText.modes.islands,
    type: QuestionType.ISLANDS,
    display: { country: true },
  },
  {
    id: 13,
    kind: "map",
    ...gameText.modes.lakes,
    type: QuestionType.LAKES,
    display: { country: true },
  },
  {
    id: 14,
    kind: "map",
    ...gameText.modes.basins,
    type: QuestionType.BASINS,
    display: { country: true },
  },
] satisfies ({
  id: number;
  name: string;
  description: string;
  icon: string;
  display: GameMapDisplay;
} & (
  | { kind: "map"; type: QuestionType }
  | { kind: "countryGuess" }
  | { kind: "mixed"; categoryId: number }
))[];

export const DAILY_MODE = {
  id: 100 as number,
  kind: "mixed",
  categoryId: 0,
  ...gameText.dailyMode,
  display: { country: true },
} satisfies { id: number; kind: "mixed"; categoryId: number; display: GameMapDisplay };

export const FRIEND_CHALLENGE_MODE = {
  id: 101,
  kind: "mixed",
  categoryId: 0,
  name: "Izziv med igralci",
  description: "Isti nabor vprašanj kot tvoj nasprotnik.",
  icon: "⚔️",
  display: { country: true },
} satisfies {
  id: number;
  kind: "mixed";
  categoryId: number;
  name: string;
  description: string;
  icon: string;
  display: GameMapDisplay;
};

export type GameMode = (typeof GAME_MODES)[number] | typeof DAILY_MODE | typeof FRIEND_CHALLENGE_MODE;
export type GamePhase = "ready" | "selecting" | "started" | "paused" | "completed";

export type QuestionResult = {
  prompt: string;
  submittedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  pointsEarned: number;
  quality: 'good' | 'medium' | 'bad';
  distanceKm?: number;
};

export type GameData = {
  phase: GamePhase;
  activeMode: GameMode | null;
  questions: (Question | CountryGuessQuestion | MixedQuestion)[];
  points: number;
  correctAnswers: number;
  questionResults: QuestionResult[];
  answerFeedbacks: QuestionFeedback[];
  selectedAnswer: string | null;
  selectedCoordinates: LngLat | null;
  questionIndex: number;
  loadingModeId: number | null;
  error: string | null;
  elapsedMs: number;
  startedAsGuest: boolean;
  mapGameId: string | null;
  countryGuessGameId: string | null;
  mixedGameId: string | null;
};

export type GameAction =
  | { type: "reset"; phase: GamePhase }
  | { type: "phase"; phase: GamePhase }
  | { type: "error"; message: string | null }
  | { type: "loading"; modeId: number | null }
  | {
      type: "modeLoaded";
      mode: GameMode;
      questions: GameData["questions"];
      startedAsGuest?: boolean;
      mapGameId?: string;
      countryGuessGameId?: string;
      mixedGameId?: string;
    }
  | { type: "selectAnswer"; coordinates: LngLat; answer: string }
  | {
      type: "submitAnswer";
      result: QuestionResult;
      feedback: QuestionFeedback;
    }
  | { type: "wrongGuess"; answer: string }
  | { type: "tick"; milliseconds: number }
  | {
      type: "countryGuessFinished";
      hits: number;
      elapsedMs: number;
      questionResults: QuestionResult[];
    }
  | { type: "nextQuestion" };

export const initialGameData = (phase: GamePhase = "ready"): GameData => ({
  phase,
  activeMode: null,
  questions: [],
  points: 0,
  correctAnswers: 0,
  questionResults: [],
  answerFeedbacks: [],
  selectedAnswer: null,
  selectedCoordinates: null,
  questionIndex: 0,
  loadingModeId: null,
  error: null,
  elapsedMs: 0,
  startedAsGuest: false,
  mapGameId: null,
  countryGuessGameId: null,
  mixedGameId: null,
});

export const gameReducer = (state: GameData, action: GameAction): GameData => {
  switch (action.type) {
    case "reset":
      return initialGameData(action.phase);
    case "phase":
      return { ...state, phase: action.phase };
    case "error":
      return { ...state, error: action.message };
    case "loading":
      return { ...state, loadingModeId: action.modeId };
    case "modeLoaded":
      return {
        ...state,
        phase: "started",
        activeMode: action.mode,
        questions: action.questions,
        startedAsGuest: action.startedAsGuest ?? false,
        mapGameId: action.mapGameId ?? null,
        countryGuessGameId: action.countryGuessGameId ?? null,
        mixedGameId: action.mixedGameId ?? null,
      };
    case "selectAnswer":
      return {
        ...state,
        selectedCoordinates: action.coordinates,
        selectedAnswer: action.answer,
      };
    case "submitAnswer":
      return {
        ...state,
        questionResults: [...state.questionResults, action.result],
        answerFeedbacks: [...state.answerFeedbacks, action.feedback],
        points: state.points + action.result.pointsEarned,
        correctAnswers:
          state.correctAnswers + Number(action.result.isCorrect),
      };
    case "wrongGuess":
      return { ...state, selectedAnswer: action.answer };
    case "tick":
      return { ...state, elapsedMs: state.elapsedMs + action.milliseconds };
    case "countryGuessFinished":
      return {
        ...state,
        phase: "completed",
        points: action.hits,
        correctAnswers: action.hits,
        elapsedMs: action.elapsedMs,
        questionResults: action.questionResults,
      };
    case "nextQuestion":
      return {
        ...state,
        questionIndex: state.questionIndex + 1,
        selectedAnswer: null,
        selectedCoordinates: null,
      };
  }
};

export function useGame() {
  return useReducer(gameReducer, initialGameData());
}
