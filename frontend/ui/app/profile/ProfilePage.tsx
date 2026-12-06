'use client';

import Link from 'next/link';
import PageHeader from '../PageHeader';
import AppLoadingSpinner from '../AppLoadingSpinner';
import { useAuth } from '../AuthProvider';
import { gameText } from '../gameText';
import { ProfileIcon } from './ProfileIcons';
import { BadgeGrid, BarList, ContinentGrid, formatNumber, formatPercent, HistoryTable, ImprovePanel, Section, TrendChart } from './ProfileSections';
import { useProfileStats } from './useProfileStats';
import pageStyles from '../pages.module.css';
import styles from './ProfilePage.module.css';
import { useGameHistory } from './useGameHistory';
import { useAreasToImprove } from './useAreasToImprove';

const text = gameText.profilePage;

export default function ProfilePage() {
  const { user, logout, openAuthDialog } = useAuth();
  const { stats, error, isLoading } = useProfileStats(user?.id);
  const history = useGameHistory(user?.id);
  const improve = useAreasToImprove(user?.id);

  if (!user) {
    return (
      <>
        <PageHeader eyebrow={text.eyebrow} title={text.guestTitle} description={text.guestDescription} />
        <section className={pageStyles.card}>
          <button type="button" className={pageStyles.primaryButton} onClick={openAuthDialog}>
            {gameText.auth.openLabel}
          </button>
        </section>
      </>
    );
  }

  const memberSince = new Date(user.createdAt).toLocaleDateString('sl-SI');
  const level = stats?.level;
  const levelPercent = level ? Math.min(100, Math.round((level.xp / level.xpForNextLevel) * 100)) : 0;
  const trend = stats?.trend ?? [];
  const trendChange = trend.length > 1 ? Math.round(trend[trend.length - 1].accuracy - trend[0].accuracy) : null;

  return (
    <div className={styles.page}>
      {stats?.recentAchievement && stats.totals.gamesPlayed > 0 && (
        <div className={styles.banner} role="status">
          <span className={styles.bannerIcon}>
            <ProfileIcon name="medal" />
          </span>
          <div className={styles.bannerText}>
            <span className={styles.bannerEyebrow}>{text.achievementEyebrow}</span>
            <strong>
              {text.achievement(
                stats.recentAchievement.level,
                stats.recentAchievement.levelTitle,
                stats.recentAchievement.badgeName,
              )}
            </strong>
          </div>
          <span className={styles.bannerXp}>
            +{formatNumber(stats.recentAchievement.xp)} {text.xpUnit}
          </span>
        </div>
      )}

      <section id="raven" className={styles.profileCard} aria-labelledby="profile-name">
        <div className={styles.profileHead}>
          <span className={styles.avatar} aria-hidden="true">
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <div className={styles.identity}>
            <p className={styles.levelEyebrow}>
              {level && <span>{text.levelEyebrow(level.level, level.title)}</span>}
            </p>
            <h1 id="profile-name" className={styles.name}>
              {user.username}
            </h1>
            <p className={styles.meta}>
              {user.email} · {text.memberSinceLabel} {memberSince}
            </p>
          </div>
          <div className={styles.actions}>
            <Link href="/" className={pageStyles.primaryLink}>
              {text.newQuiz}
            </Link>
            <button type="button" className={pageStyles.secondaryButton} onClick={logout}>
              {gameText.auth.logoutLabel}
            </button>
          </div>
        </div>

        {level && (
          <div className={styles.levelProgress}>
            <div className={styles.levelProgressHead}>
              <span id="level-progress-label">{text.levelProgress(level.nextLevel, level.nextTitle)}</span>
              <span className={styles.mono}>
                {formatNumber(level.xp)} / {formatNumber(level.xpForNextLevel)} {text.xpUnit}
              </span>
            </div>
            <div
              className={styles.levelTrack}
              role="progressbar"
              aria-labelledby="level-progress-label"
              aria-valuemin={0}
              aria-valuemax={level.xpForNextLevel}
              aria-valuenow={level.xp}
            >
              <div className={styles.levelFill} style={{ width: `${levelPercent}%` }} />
            </div>
          </div>
        )}
      </section>

      {isLoading && <AppLoadingSpinner label={text.loading} />}
      {error && <p className={pageStyles.notice}>{error}</p>}

      {stats && stats.totals.gamesPlayed === 0 ? (
        <section className={styles.firstGame} aria-labelledby="first-game-title">
          <span className={styles.firstGameIcon}>
            <ProfileIcon name="compass" />
          </span>
          <h2 id="first-game-title" className={styles.firstGameTitle}>
            {text.firstGameTitle}
          </h2>
          <p className={styles.firstGameDescription}>{text.firstGameDescription}</p>
          <ul className={styles.firstGameBenefits}>
            <li>{text.firstGameBenefits.points}</li>
            <li>{text.firstGameBenefits.levels}</li>
            <li>{text.firstGameBenefits.badges}</li>
          </ul>
          <Link href="/" className={pageStyles.primaryLink}>
            {text.playFirstGame}
          </Link>
        </section>
      ) : stats ? (
        <>
          <nav className={styles.jump} aria-label={text.jumpLabel}>
            <a href="#raven">{text.jump.level}</a>
            <a href="#izboljsave">{text.jump.improve}</a>
            <a href="#zgodovina">{text.jump.history}</a>
            <a href="#znacke">{text.jump.badges}</a>
          </nav>

          <dl className={styles.statGrid}>
            <div className={styles.stat}>
              <dt>{text.stats.gamesPlayed}</dt>
              <dd className={styles.statPrimary}>{formatNumber(stats.totals.gamesPlayed)}</dd>
            </div>
            <div className={styles.stat}>
              <dt>{text.stats.questionsAnswered}</dt>
              <dd>{formatNumber(stats.totals.questionsAnswered)}</dd>
            </div>
            <div className={styles.stat}>
              <dt>{text.stats.accuracy}</dt>
              <dd className={styles.statSuccess}>{formatPercent(stats.totals.accuracy, 1)}</dd>
            </div>
            <div className={styles.stat}>
              <dt>{text.stats.totalPoints}</dt>
              <dd>{formatNumber(stats.totals.totalPoints)}</dd>
            </div>
          </dl>

          <Section id="izboljsave" title={text.improveTitle}>
            <div className={styles.panel}>
              {improve.isLoading ? (
                <AppLoadingSpinner label={text.loading} />
              ) : improve.error ? (
                <p role="alert">{improve.error}</p>
              ) : (
                improve.areas && <ImprovePanel areas={improve.areas} />
              )}
            </div>
          </Section>

          <div className={styles.columns}>
            <Section
              title={text.trendTitle}
              aside={trendChange !== null && <span className={styles.delta}>{text.trendDelta(trendChange)}</span>}
            >
              <div className={styles.panel}>
                <TrendChart points={trend} />
              </div>
            </Section>
            <Section title={text.categoriesTitle}>
              <div className={styles.panel}>
                <BarList items={stats.categories} />
              </div>
            </Section>
            <Section id="zgodovina" title={text.historyTitle}>
              {history.isLoading ? (
                <AppLoadingSpinner label={text.loading} />
              ) : (
                <>
                  {history.error && <p role="alert">{history.error}</p>}
                  <HistoryTable entries={history.entries} />
                  {history.hasMore && (
                    <button
                      type="button"
                      className={pageStyles.secondaryButton}
                      onClick={history.loadMore}
                      disabled={history.isLoadingMore}
                    >
                      {history.isLoadingMore ? text.historyLoadingMore : text.historyMore}
                    </button>
                  )}
                </>
              )}
            </Section>
            <Section title={text.continentsTitle}>
              <div className={styles.panel}>
                <ContinentGrid items={stats.continents} />
              </div>
            </Section>
          </div>

          <Section id="znacke" title={text.badgesTitle}>
            <BadgeGrid badges={stats.badges} />
          </Section>
        </>
      ) : null}
    </div>
  );
}
