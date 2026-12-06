import { MAX_POINTS } from "./scoring.js";

export type ScoreHistoryGroupBy = "day" | "week";

export interface MapScoreHistoryRow {
  period: string;
  gamesPlayed: number;
  totalPoints: number;
  correctAnswers: number;
  totalQuestions: number;
}

export interface CountryGuessScoreHistoryRow {
  period: string;
  gamesPlayed: number;
  correctAnswers: number;
  totalQuestions: number;
}

interface MapScoreHistory {
  gamesPlayed: number;
  totalPoints: number;
  possiblePoints: number;
  correctAnswers: number;
  totalQuestions: number;
  accuracy: number;
}

interface CountryGuessScoreHistory {
  gamesPlayed: number;
  correctAnswers: number;
  totalQuestions: number;
  accuracy: number;
}

interface ScoreHistoryEntry {
  period: string;
  map: MapScoreHistory;
  countryGuess: CountryGuessScoreHistory;
}

// Zaokroži natančnost na eno decimalno mesto
const calculateAccuracy = (correct: number, total: number) =>
  total === 0 ? 0 : Number(((correct / total) * 100).toFixed(1));

// Združi rezultate obeh načinov igre po istem obdobju
export const formatScoreHistory = (
  groupBy: ScoreHistoryGroupBy,
  mapRows: MapScoreHistoryRow[],
  countryGuessRows: CountryGuessScoreHistoryRow[],
) => {
  const periods = new Map<string, ScoreHistoryEntry>();

  const getPeriod = (period: string) => {
    let entry = periods.get(period);

    if (!entry) {
      entry = {
        period,
        map: {
          gamesPlayed: 0,
          totalPoints: 0,
          possiblePoints: 0,
          correctAnswers: 0,
          totalQuestions: 0,
          accuracy: 0,
        },
        countryGuess: {
          gamesPlayed: 0,
          correctAnswers: 0,
          totalQuestions: 0,
          accuracy: 0,
        },
      };

      periods.set(period, entry);
    }

    return entry;
  };

  for (const row of mapRows) {
    const entry = getPeriod(row.period);

    entry.map.gamesPlayed = Number(row.gamesPlayed);
    entry.map.totalPoints = Number(row.totalPoints);
    entry.map.correctAnswers = Number(row.correctAnswers);
    entry.map.totalQuestions = Number(row.totalQuestions);
  }

  for (const row of countryGuessRows) {
    const entry = getPeriod(row.period);

    entry.countryGuess.gamesPlayed = Number(row.gamesPlayed);
    entry.countryGuess.correctAnswers = Number(row.correctAnswers);
    entry.countryGuess.totalQuestions = Number(row.totalQuestions);
  }

  const results = [...periods.values()]
    .map((entry) => {
      entry.map.possiblePoints =
        entry.map.totalQuestions * MAX_POINTS;

      entry.map.accuracy = calculateAccuracy(
        entry.map.correctAnswers,
        entry.map.totalQuestions,
      );

      entry.countryGuess.accuracy = calculateAccuracy(
        entry.countryGuess.correctAnswers,
        entry.countryGuess.totalQuestions,
      );

      return entry;
    })
    .sort((a, b) => a.period.localeCompare(b.period));

  return {
    groupBy,
    results,
  };
};
