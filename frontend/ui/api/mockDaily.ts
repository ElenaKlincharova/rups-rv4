import type { DailyRanking } from './types';

export interface ClassResult {
  name: string;
  correct: number;
  points: number;
}

export interface ReceivedChallenge {
  id: string;
  from: string;
  category: string;
  questionCount: number;
  minutesAgo: number;
}

export interface SentChallenge {
  id: string;
  to: string;
  category: string;
  myPoints: number | null;
}

export interface FinishedChallenge {
  id: string;
  opponent: string;
  category: string;
  myPoints: number;
  theirPoints: number;
}

export interface DailyClassOverview {
  className: string;
  results: ClassResult[];
  received: ReceivedChallenge[];
  sent: SentChallenge[];
  finished: FinishedChallenge[];
}

const RESULTS: ClassResult[] = [
  { name: 'Luka Kovačič', correct: 9, points: 9140 },
  { name: 'Eva Zupan', correct: 9, points: 8760 },
  { name: 'Jan Novak', correct: 8, points: 8390 },
  { name: 'Nik Vidmar', correct: 7, points: 7950 },
  { name: 'Ana Kranjc', correct: 7, points: 7640 },
  { name: 'Timotej Krajnc', correct: 7, points: 7480 },
  { name: 'Zala Potočnik', correct: 7, points: 7310 },
  { name: 'Žan Mlakar', correct: 6, points: 7020 },
  { name: 'Maša Kos', correct: 6, points: 6870 },
  { name: 'Tim Golob', correct: 6, points: 6540 },
  { name: 'Nina Vidic', correct: 5, points: 6210 },
  { name: 'Rok Korošec', correct: 5, points: 5980 },
  { name: 'Lara Bizjak', correct: 5, points: 5620 },
  { name: 'Matic Hribar', correct: 4, points: 5130 },
  { name: 'Sara Turk', correct: 4, points: 4760 },
  { name: 'Gal Zajc', correct: 3, points: 4210 },
  { name: 'Pia Oblak', correct: 3, points: 3680 },
];

export const getMockDailyClassOverview = async (): Promise<DailyClassOverview> => ({
  className: '3. B',
  results: RESULTS,
  received: [
    { id: 'r1', from: 'Luka Kovačič', category: 'Geopolitika', questionCount: 10, minutesAgo: 25 },
    { id: 'r2', from: 'Nik Vidmar', category: 'Reke', questionCount: 10, minutesAgo: 120 },
  ],
  sent: [{ id: 's1', to: 'Eva Zupan', category: 'Gorstva', myPoints: 7680 }],
  finished: [
    { id: 'f1', opponent: 'Timotej Krajnc', category: 'Glavna mesta', myPoints: 8410, theirPoints: 7890 },
    { id: 'f2', opponent: 'Jan Novak', category: 'Prepoznavanje slik', myPoints: 7120, theirPoints: 7540 },
  ],
});


export const getMockDailyRanking = async (): Promise<DailyRanking> => ({
  date: new Date().toISOString().slice(0, 10),
  questionCount: 10,
  participants: RESULTS.length,
  entries: RESULTS.slice(0, 10).map((result, index) => ({
    rank: index + 1,
    username: result.name,
    score: result.points,
    correctAnswers: result.correct,
    isMe: false,
  })),
  me: null,
});