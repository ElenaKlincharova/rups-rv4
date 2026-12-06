import type {
  Feature,
  FeatureCollection,
  GeoJsonProperties,
  Geometry,
  Position,
} from 'geojson';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface RegistrationData extends LoginData {
  username: string;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  rank: number;
}

export type BadgeIcon = 'compass' | 'flame' | 'drop' | 'flag';

export interface ProfileLevel {
  level: number;
  title: string;
  xp: number;
  xpForNextLevel: number;
  nextLevel: number;
  nextTitle: string;
}

export interface ProfileTotals {
  gamesPlayed: number;
  questionsAnswered: number;
  accuracy: number;
  totalPoints: number;
}

export interface ProfileTrendPoint {
  date: string;
  accuracy: number;
}

export interface ProfileMetric {
  id: string;
  name: string;
  accuracy: number;
}

export interface ProfileHistoryEntry {
  id: string;
  category: string;
  playedAt: string;
  correct: number;
  total: number;
  points: number;
}

export interface ProfileBadge {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  icon: BadgeIcon;
  progress?: { current: number; target: number; unit?: '%' };
}

export interface ProfileAchievement {
  xp: number;
  level: number;
  levelTitle: string;
  badgeName: string;
}

export interface ProfileStats {
  level: ProfileLevel;
  totals: ProfileTotals;
  trend: ProfileTrendPoint[];
  categories: ProfileMetric[];
  continents: ProfileMetric[];
  history: ProfileHistoryEntry[];
  badges: ProfileBadge[];
  recentAchievement?: ProfileAchievement;
}

export interface Question {
  id: number;
  prompt: string;
  hint: string;
  fact: string;
  locationName?: string;
}

export interface QuestionGame {
  id: string;
  questions: Question[];
}

export interface CheckQuestionAnswer {
  gameId: string;
  questionId: number;
  answer: LngLat;
}

export interface QuestionAnswerFeedback {
  correctAnswer: LngLat;
  correctness: 'yes' | 'no' | 'partially';
  points: number;
  distanceKm: number;
}

export interface CountryGuessQuestion extends Question {
  mapCountries: string[];
}

export interface CountryGuessGame {
  id: string;
  questions: CountryGuessQuestion[];
}

export interface CountryGuessRound {
  gameId: string;
  questionId: number;
}

export interface CheckCountryGuess extends CountryGuessRound {
  answer: string;
}

export interface CountryGuessFeedback {
  isCorrect: boolean;
  // Strežnik ime razkrije šele, ko je država uganjena ali preskočena
  correctAnswer: string | null;
  finished: boolean;
}

export interface CountryGuessResult {
  hits: number;
  totalQuestions: number;
  elapsedMs: number;
  rounds: {
    questionId: number;
    correctAnswer: string;
    submittedAnswer: string | null;
    isCorrect: boolean;
  }[];
}

export enum QuestionType {
  COUNTRIES = 'countries',
  CITIES = 'cities',
  MAJOR_CITIES = 'major_cities',
  LANDFORMS = 'landforms',
  SEAS = 'seas',
  ISLANDS = 'islands',
  LAKES = 'lakes',
  BASINS = 'basins',
}

export type GeoJsonPosition = Position;
export type GeoJsonGeometry = Geometry;
export type GeoJsonFeature = Feature<Geometry, GeoJsonProperties>;
export type MapGeoData = FeatureCollection<Geometry, GeoJsonProperties>;

export type GameModeKind = 'map' | 'countryGuess' | 'mixed';

export interface GameModeInfo {
  id: number;
  slug: string;
  kind: GameModeKind;
}

export interface GameHistoryEntry {
  id: string;
  gameModeId: number | null;
  playedAt: string;
  correct: number;
  total: number;
  points: number;
}

export interface GameHistoryPage {
  games: GameHistoryEntry[];
  total: number;
  limit: number;
  offset: number;
}

export const CONTINENTS = ['europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania'] as const;
export type Continent = (typeof CONTINENTS)[number];

export interface AreaToImprove {
  id: string;
  name: string;
  accuracy: number;
  questions: number;
}

export interface CategoryToImprove extends AreaToImprove {
  gameModeId: number | null;
}

export interface AreasToImprove {
  categories: CategoryToImprove[];
  continents: AreaToImprove[];
  minQuestions: number;
  goodAccuracy: number;
}

export interface DailyRankingEntry {
  rank: number;
  username: string;
  score: number;
  correctAnswers: number;
  isMe: boolean;
}

export interface DailyRanking {
  date: string;
  questionCount: number;
  participants: number;
  entries: DailyRankingEntry[];
  me: { rank: number; score: number; correctAnswers: number } | null;
}