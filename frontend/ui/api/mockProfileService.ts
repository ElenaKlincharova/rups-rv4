import type { ProfileStats } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const TREND = [65, 67, 69, 71, 73, 76, 79];

const daysAgo = (days: number, hours = 0, minutes = 0) => {
  const date = new Date(Date.now() - days * DAY_MS);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
};

const LEVELS = [
  { level: 14, title: 'Kartograf', xpForNextLevel: 4000 },
  { level: 15, title: 'Geografski mojster', xpForNextLevel: 4600 },
  { level: 16, title: 'Mojster meridianov', xpForNextLevel: 5200 },
];
const BASE_XP = 3420;
const XP_PER_GAME = 600;

let simulatedGames = 0;
export const simulateMockGameCompleted = () => {
  simulatedGames += 1;
};

const mockLevel = (): ProfileStats['level'] => {
  let index = 0;
  let xp = BASE_XP + simulatedGames * XP_PER_GAME;
  while (index < LEVELS.length - 1 && xp >= LEVELS[index].xpForNextLevel) {
    xp -= LEVELS[index].xpForNextLevel;
    index += 1;
  }
  const current = LEVELS[index];
  const next = LEVELS[Math.min(index + 1, LEVELS.length - 1)];
  return {
    level: current.level,
    title: current.title,
    xp: Math.min(xp, current.xpForNextLevel),
    xpForNextLevel: current.xpForNextLevel,
    nextLevel: next.level,
    nextTitle: next.title,
  };
};

export const getMockProfileStats = async (): Promise<ProfileStats> => ({
  level: mockLevel(),
  totals: { gamesPlayed: 42, questionsAnswered: 420, accuracy: 78.4, totalPoints: 48620 },
  trend: TREND.map((accuracy, index) => ({ date: daysAgo((TREND.length - 1 - index) * 4), accuracy })),
  categories: [
    { id: 'capital-cities', name: 'Glavna mesta', accuracy: 86 },
    { id: 'countries-and-regions', name: 'Države in regije', accuracy: 81 },
    { id: 'landmarks', name: 'Zgodovinske znamenitosti', accuracy: 74 },
    { id: 'rivers-and-mountains', name: 'Reke in gorstva', accuracy: 68 },
    { id: 'geopolitics', name: 'Geopolitika', accuracy: 62 },
  ],
  continents: [
    { id: 'europe', name: 'Evropa', accuracy: 92 },
    { id: 'north-america', name: 'Severna Amerika', accuracy: 84 },
    { id: 'asia', name: 'Azija', accuracy: 76 },
    { id: 'south-america', name: 'Južna Amerika', accuracy: 68 },
    { id: 'africa', name: 'Afrika', accuracy: 64 },
    { id: 'oceania', name: 'Oceanija', accuracy: 79 },
  ],
  history: [
    { id: 'game-3', category: 'Dnevni izziv #142', playedAt: daysAgo(0, 8, 15), correct: 8, total: 10, points: 8120 },
    { id: 'game-2', category: 'Zgodovinske znamenitosti', playedAt: daysAgo(1, 17, 40), correct: 6, total: 10, points: 6840 },
    { id: 'game-1', category: 'Geopolitika', playedAt: daysAgo(3, 14, 5), correct: 9, total: 10, points: 8430 },
  ],
  badges: [
    {
      id: 'world-traveller',
      name: 'Svetovni popotnik',
      description: 'Odigraj vsaj eno igro na vseh šestih celinah.',
      unlocked: true,
      icon: 'compass',
    },
    {
      id: 'weekly-streak',
      name: 'Tedenski niz',
      description: 'Odigraj dnevni izziv 7 dni zapored.',
      unlocked: true,
      icon: 'flame',
    },
    simulatedGames > 0
      ? {
          id: 'river-master',
          name: 'Mojster rek',
          description: 'Pravilni odgovori na 50 vprašanj v kategoriji Reke.',
          unlocked: true,
          icon: 'drop',
        }
      : {
          id: 'river-master',
          name: 'Mojster rek',
          description: 'Pogoj: Pravilni odgovori na 50 vprašanj v kategoriji Reke.',
          unlocked: false,
          icon: 'drop',
          progress: { current: 34, target: 50 },
        },
    {
      id: 'geopolitical-strategist',
      name: 'Geopolitični strateg',
      description: 'Pogoj: Dosezi 90 % natančnost v kategoriji Geopolitika.',
      unlocked: false,
      icon: 'flag',
      progress: { current: 62, target: 90, unit: '%' },
    },
  ],
  recentAchievement: { xp: 250, level: 14, levelTitle: 'Kartograf', badgeName: 'Svetovni popotnik' },
});
