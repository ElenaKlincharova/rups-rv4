export const MAX_POINTS_PER_QUESTION = 1000;
export const MIN_QUESTIONS = 10;
export const GOOD_ACCURACY = 85;

export type AreaStats = {
  id: string;
  questions: number;
  earnedPoints: number;
};

export type WeakArea = {
  id: string;
  accuracy: number;
  questions: number;
};

export const accuracyOf = (earnedPoints: number, questions: number) =>
  questions === 0 ? 0 : Number(((earnedPoints / (questions * MAX_POINTS_PER_QUESTION)) * 100).toFixed(1));

export const pickWeakAreas = (stats: AreaStats[], limit: number): WeakArea[] =>
  stats
    .filter((area) => area.questions >= MIN_QUESTIONS)
    .map((area) => ({
      id: area.id,
      accuracy: accuracyOf(area.earnedPoints, area.questions),
      questions: area.questions,
    }))
    .filter((area) => area.accuracy < GOOD_ACCURACY)
    .sort((a, b) => a.accuracy - b.accuracy || b.questions - a.questions)
    .slice(0, limit);