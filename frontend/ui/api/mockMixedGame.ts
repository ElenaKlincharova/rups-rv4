import {
  ALL_CONCEPTS,
  CATEGORY,
  CONCEPTS_BY_CATEGORY,
  IMAGES,
  type Concept,
  type Variant,
} from './mixedQuestionBank';
import type {
  CheckMixedAnswer,
  MixedAnswerFeedback,
  MixedGame,
  MixedGameResult,
  MixedGameRound,
  MixedQuestion,
} from './mixedTypes';
import type { LngLat } from './types';
import { distanceKm, isInsideWorldCountry, nearestWorldBoundaryDistance } from './worldShapes';

const QUESTIONS_PER_GAME = 10;
const MAX_POINTS = 1000;
const MIN_TEXT_POINTS = 100;
const POINTS_LOST_PER_WRONG_GUESS = 300;
const DISTANCE_FALLOFF_KM = 600;
const PARTIAL_TOLERANCE_FACTOR = 4;
const COUNTRY_PARTIAL_KM = 250;

type Rng = () => number;

const mulberry32 = (seed: number): Rng => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const hashString = (value: string): number => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const shuffled = <T,>(items: readonly T[], rng: Rng): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const normalizeAnswer = (answer: string) =>
  answer
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

type GameItem = { id: string; concept: Concept; variant: Variant };

const variantKind = (variant: Variant) => `${variant.image ? 'image-' : ''}${variant.format}`;

const pickItems = (candidates: readonly Concept[], count: number, rng: Rng): GameItem[] => {
  const usedTopics = new Set<string>();
  const usedImages = new Set<string>();
  const kindCounts = new Map<string, number>();
  const items: GameItem[] = [];

  for (const concept of candidates) {
    if (items.length >= count) break;
    if (usedTopics.has(concept.topic)) continue;

    const options = concept.variants
      .map((variant, index) => ({ variant, index }))
      .filter(({ variant }) => !variant.image || !usedImages.has(variant.image));
    if (options.length === 0) continue;

    const fewest = Math.min(...options.map(({ variant }) => kindCounts.get(variantKind(variant)) ?? 0));
    const best = options.filter(({ variant }) => (kindCounts.get(variantKind(variant)) ?? 0) === fewest);
    const { variant, index } = best[Math.floor(rng() * best.length)];

    usedTopics.add(concept.topic);
    if (variant.image) usedImages.add(variant.image);
    kindCounts.set(variantKind(variant), (kindCounts.get(variantKind(variant)) ?? 0) + 1);
    items.push({ id: `${concept.id}:${index}`, concept, variant });
  }

  return items;
};

type RoundState = {
  wrongGuesses: number;
  lastAnswer: string | null;
  finished: boolean;
  submittedAnswer: string | null;
  isCorrect: boolean;
  points: number;
};

type MockGame = { items: GameItem[]; rounds: Map<string, RoundState> };

const games = new Map<string, MockGame>();
let lastGameId = 0;

const toQuestion = ({ id, concept, variant }: GameItem): MixedQuestion => ({
  id,
  categoryId: concept.categoryId,
  format: variant.format,
  prompt: variant.prompt,
  hint: variant.hint,
  imageUrl: variant.image ? IMAGES[variant.image].src : undefined,
  imageAlt: variant.image ? IMAGES[variant.image].alt : undefined,
  highlight: variant.highlight,
});

const register = (items: GameItem[]): MixedGame => {
  const id = `mock-mixed-game-${++lastGameId}`;
  games.set(id, { items, rounds: new Map() });
  return { id, questions: items.map(toQuestion) };
};

export const createMockMixedGame = async (categoryId: number): Promise<MixedGame> => {
  const pool = CONCEPTS_BY_CATEGORY[categoryId];
  if (!pool) throw new RangeError(`Način igre ${categoryId} ne obstaja.`);
  return register(pickItems(shuffled(pool, Math.random), QUESTIONS_PER_GAME, Math.random));
};

export const createMockDailyGame = async (dateKey: string): Promise<MixedGame> => {
  const rng = mulberry32(hashString(`meridiani-daily-${dateKey}`));
  const firstPerCategory = Object.values(CATEGORY).map((categoryId) => {
    const pool = CONCEPTS_BY_CATEGORY[categoryId];
    return pool[Math.floor(rng() * pool.length)];
  });
  const rest = shuffled(ALL_CONCEPTS, rng);
  const items = pickItems([...shuffled(firstPerCategory, rng), ...rest], QUESTIONS_PER_GAME, rng);
  return register(shuffled(items, rng));
};

const findRound = (gameId: string, questionId: string) => {
  const game = games.get(gameId);
  const item = game?.items.find(({ id }) => id === questionId);
  if (!game || !item) throw new RangeError(`Vprašanje ${questionId} ne obstaja.`);
  const round = game.rounds.get(questionId) ?? {
    wrongGuesses: 0,
    lastAnswer: null,
    finished: false,
    submittedAnswer: null,
    isCorrect: false,
    points: 0,
  };
  if (round.finished) throw new RangeError(`Vprašanje ${questionId} je že zaključeno.`);
  game.rounds.set(questionId, round);
  return { item, round };
};

const pointsForDistance = (distance: number, tolerance: number) =>
  distance <= tolerance ? MAX_POINTS : Math.round(MAX_POINTS * Math.exp(-(distance - tolerance) / DISTANCE_FALLOFF_KM));

const nearest = (point: LngLat, locations: LngLat[]) =>
  locations
    .map((location) => ({ location, distance: distanceKm(point, location) }))
    .reduce((best, candidate) => (candidate.distance < best.distance ? candidate : best));

const checkMapPoint = (concept: Concept, point: LngLat): Omit<MixedAnswerFeedback, 'isFinal' | 'correctName' | 'fact'> & { isCorrect: boolean } => {
  if (concept.clickCountry) {
    const target = concept.locations[0];
    if (isInsideWorldCountry(point, concept.clickCountry)) {
      return { correctness: 'yes', points: MAX_POINTS, correctLocation: target, distanceKm: 0, isCorrect: true };
    }
    const distance = nearestWorldBoundaryDistance(point, concept.clickCountry);
    return {
      correctness: distance <= COUNTRY_PARTIAL_KM ? 'partially' : 'no',
      points: pointsForDistance(distance, 0),
      correctLocation: target,
      distanceKm: distance,
      isCorrect: false,
    };
  }

  const { location, distance } = nearest(point, concept.locations);
  const tolerance = concept.toleranceKm;
  return {
    correctness: distance <= tolerance ? 'yes' : distance <= tolerance * PARTIAL_TOLERANCE_FACTOR ? 'partially' : 'no',
    points: pointsForDistance(distance, tolerance),
    correctLocation: location,
    distanceKm: distance,
    isCorrect: distance <= tolerance,
  };
};

const finishRound = (round: RoundState, isCorrect: boolean, points: number, submitted: string | null) => {
  round.finished = true;
  round.isCorrect = isCorrect;
  round.points = points;
  round.submittedAnswer = submitted;
};

export const checkMockMixedAnswer = async ({ gameId, questionId, answer }: CheckMixedAnswer): Promise<MixedAnswerFeedback> => {
  const { item, round } = findRound(gameId, questionId);
  const { concept, variant } = item;

  if (answer.kind !== variant.format) {
    throw new TypeError('Vrsta odgovora se ne ujema z vrsto vprašanja.');
  }

  if (answer.kind === 'map') {
    const result = checkMapPoint(concept, answer.point);
    finishRound(round, result.isCorrect, result.points, `${answer.point.lat.toFixed(2)}, ${answer.point.lng.toFixed(2)}`);
    const { isCorrect: _isCorrect, ...feedback } = result;
    return { ...feedback, isFinal: true, correctName: concept.name, fact: concept.fact };
  }

  round.lastAnswer = answer.text;
  const accepted = [concept.name, ...concept.aliases].map(normalizeAnswer);
  if (!accepted.includes(normalizeAnswer(answer.text))) {
    round.wrongGuesses += 1;
    return { correctness: 'no', points: 0, isFinal: false, correctName: null, correctLocation: null, distanceKm: null, fact: null };
  }

  const points = Math.max(MIN_TEXT_POINTS, MAX_POINTS - POINTS_LOST_PER_WRONG_GUESS * round.wrongGuesses);
  finishRound(round, round.wrongGuesses === 0, points, answer.text);
  return {
    correctness: round.wrongGuesses === 0 ? 'yes' : 'partially',
    points,
    isFinal: true,
    correctName: concept.name,
    correctLocation: concept.locations[0],
    distanceKm: null,
    fact: concept.fact,
  };
};

export const skipMockMixedQuestion = async ({ gameId, questionId }: { gameId: string; questionId: string }): Promise<MixedAnswerFeedback> => {
  const { item, round } = findRound(gameId, questionId);
  finishRound(round, false, 0, round.lastAnswer);
  return {
    correctness: 'no',
    points: 0,
    isFinal: true,
    correctName: item.concept.name,
    correctLocation: item.concept.locations[0],
    distanceKm: null,
    fact: item.concept.fact,
  };
};

export const finishMockMixedGame = async (gameId: string): Promise<MixedGameResult> => {
  const game = games.get(gameId);
  if (!game) throw new RangeError(`Igra ${gameId} ne obstaja.`);

  const rounds: MixedGameRound[] = game.items.flatMap(({ id, concept, variant }) => {
    const round = game.rounds.get(id);
    if (!round?.finished) return [];
    return [{
      questionId: id,
      prompt: variant.prompt,
      correctName: concept.name,
      submittedAnswer: round.submittedAnswer,
      isCorrect: round.isCorrect,
      points: round.points,
    }];
  });

  return {
    totalPoints: rounds.reduce((sum, round) => sum + round.points, 0),
    correctAnswers: rounds.filter((round) => round.isCorrect).length,
    rounds,
  };
};
