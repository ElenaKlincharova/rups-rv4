export interface DailyQuestionCandidate {
  id: number;
  category: string;
}

const hashString = (value: string): number => {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
};

const mulberry32 = (seed: number) => {
  let state = seed;

  return () => {
    state += 0x6d2b79f5;

    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T>(items: T[], random: () => number): T[] => {
  const result = [...items];

  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }

  return result;
};

// Datum dnevnega izziva določimo po slovenskem časovnem pasu
export const getDailyDateKey = (date = new Date()): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Ljubljana",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Datuma dnevnega izziva ni mogoče določiti.");
  }

  return `${year}-${month}-${day}`;
};

// Izbere deset vprašanj iz razpoložljivih kategorij
export const selectDailyQuestions = <T extends DailyQuestionCandidate>(
  candidates: T[],
  dateKey: string,
  count = 10,
): T[] => {
  const questionsByCategory = new Map<string, T[]>();

  for (const question of [...candidates].sort(
    (first, second) =>
      first.category.localeCompare(second.category) ||
      first.id - second.id,
  )) {
    const categoryQuestions =
      questionsByCategory.get(question.category) ?? [];

    categoryQuestions.push(question);
    questionsByCategory.set(question.category, categoryQuestions);
  }

  const totalQuestions = [...questionsByCategory.values()].reduce(
    (total, categoryQuestions) => total + categoryQuestions.length,
    0,
  );

  if (totalQuestions < count) {
    throw new RangeError(
      `Za dnevni izziv je potrebnih vsaj ${count} vprašanj.`,
    );
  }

  const random = mulberry32(hashString(`meridiani-daily-${dateKey}`));

  // Premešamo vprašanja znotraj vsake kategorije
  const shuffledCategories = [...questionsByCategory.entries()].map(
    ([category, categoryQuestions]) => [
      category,
      shuffle(categoryQuestions, random),
    ] as const,
  );

  // Premešamo vrstni red kategorij
  const categories = shuffle(shuffledCategories, random);

  const selectedQuestions: T[] = [];

  while (selectedQuestions.length < count) {
    let addedQuestion = false;

    for (const [, categoryQuestions] of categories) {
      if (selectedQuestions.length >= count) {
        break;
      }

      const question = categoryQuestions.shift();

      if (question) {
        selectedQuestions.push(question);
        addedQuestion = true;
      }
    }

    if (!addedQuestion) {
      break;
    }
  }

  return shuffle(selectedQuestions, random);
};

export interface DailyChallengeStreak {
  currentStreak: number;
  longestStreak: number;
}

const getPreviousDate = (date: string): string => {
  const [year, month, day] = date.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 1, day - 1));

  return previous.toISOString().slice(0, 10);
};

export const calculateDailyChallengeStreak = (
  completedDates: string[],
  today: string,
): DailyChallengeStreak => {
  const dates = [...new Set(completedDates)].sort((a, b) =>
    b.localeCompare(a),
  );

  if (dates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
    };
  }

  let longestStreak = 1;
  let currentSequence = 1;

  for (let index = 1; index < dates.length; index += 1) {
    if (dates[index] === getPreviousDate(dates[index - 1])) {
      currentSequence += 1;
      longestStreak = Math.max(longestStreak, currentSequence);
    } else {
      currentSequence = 1;
    }
  }

  const yesterday = getPreviousDate(today);
  let currentStreak = 0;

  if (dates[0] === today || dates[0] === yesterday) {
    currentStreak = 1;

    for (let index = 1; index < dates.length; index += 1) {
      if (dates[index] === getPreviousDate(dates[index - 1])) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    longestStreak,
  };
};