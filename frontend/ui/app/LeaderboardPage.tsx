'use client';

import { Leaderboards } from '@meridiani/components';
import AppLoadingSpinner from './AppLoadingSpinner';
import { useAuth } from './AuthProvider';
import { gameText } from './gameText';
import { LEADERBOARD_CONTENT, LEADERBOARD_TABS, useLeaderboard } from './useLeaderboard';
import styles from './pages.module.css';

export default function LeaderboardPage() {
  const { user } = useAuth();
  const leaderboard = useLeaderboard(user?.id);

  return (
    <div className={styles.leaderboardSlot}>
      <Leaderboards
        entries={leaderboard.entries}
        currentPlayerName={user?.username ?? gameText.playerName}
        content={LEADERBOARD_CONTENT}
        tabs={LEADERBOARD_TABS}
        activeTabId={leaderboard.activeTabId}
        onTabChange={leaderboard.selectTab}
        isLoading={leaderboard.isLoading}
        loadingLabel={<AppLoadingSpinner label={gameText.leaderboard.loadingState} />}
      />
      {leaderboard.error && <p className={styles.notice}>{leaderboard.error}</p>}
    </div>
  );
}
