import type { Metadata } from 'next';
import DailyChallenge from '../DailyChallenge';
import { gameText } from '../gameText';

export const metadata: Metadata = { title: gameText.dailyPage.title };

export default function DailyChallengeRoute() {
  return <DailyChallenge />;
}
