import type { Metadata } from 'next';
import LeaderboardPage from '../LeaderboardPage';
import { gameText } from '../gameText';

export const metadata: Metadata = { title: gameText.leaderboardPage.title };

export default function LeaderboardRoute() {
  return <LeaderboardPage />;
}
