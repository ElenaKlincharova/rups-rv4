import type { ReactNode } from 'react';
import type { AreasToImprove, AreaToImprove, ProfileBadge, ProfileHistoryEntry, ProfileMetric, ProfileTrendPoint } from '@/api/types';
import { gameText } from '../gameText';
import { ProfileIcon } from './ProfileIcons';
import styles from './ProfilePage.module.css';
import Link from 'next/link';

const LOCALE = 'sl-SI';
const text = gameText.profilePage;

export const formatNumber = (value: number, fractionDigits = 0) =>
  value.toLocaleString(LOCALE, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits, useGrouping: true });

export const formatPercent = (value: number, fractionDigits = 0) => `${formatNumber(value, fractionDigits)} %`;

type Tone = 'success' | 'primary' | 'warning';
const toneFor = (accuracy: number): Tone => (accuracy >= 85 ? 'success' : accuracy >= 70 ? 'primary' : 'warning');

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const formatPlayedAt = (iso: string) => {
  const date = new Date(iso);
  const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (dayDiff === 0) {
    return `${text.today}, ${date.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}`;
  }
  if (dayDiff === 1) return text.yesterday;
  return date.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
};

const formatShortDate = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });

type SectionProps = { id?: string; title: string; aside?: ReactNode; className?: string; children: ReactNode };

export function Section({ id, title, aside, className, children }: SectionProps) {
  const headingId = `${id ?? title}-heading`.replace(/\s+/g, '-');
  return (
    <section id={id} className={[styles.section, className].filter(Boolean).join(' ')} aria-labelledby={headingId}>
      <div className={styles.sectionHead}>
        <h2 id={headingId} className={styles.sectionTitle}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const Y_MIN = 50;
const Y_MAX = 100;
const Y_TICKS = [60, 75, 90];
const yPercent = (value: number) => ((Math.min(Y_MAX, Math.max(Y_MIN, value)) - Y_MIN) / (Y_MAX - Y_MIN)) * 100;

export function TrendChart({ points }: { points: ProfileTrendPoint[] }) {
  if (points.length < 2) return <p className={styles.empty}>{text.trendEmpty}</p>;
  const last = points.length - 1;
  const xPercent = (index: number) => (index / last) * 100;
  const line = points.map(({ accuracy }, index) => `${xPercent(index)},${100 - yPercent(accuracy)}`).join(' ');
  const labelIndexes = [0, Math.floor(last / 2), last];

  return (
    <div className={styles.chart} role="img" aria-label={text.trendLabel(points[0].accuracy, points[last].accuracy)}>
      <div className={styles.plot} aria-hidden="true">
        {Y_TICKS.map((tick) => (
          <div key={tick} className={styles.gridLine} style={{ bottom: `${yPercent(tick)}%` }}>
            <span className={styles.tickLabel}>{tick}%</span>
          </div>
        ))}
        <svg className={styles.trendLine} viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={line} vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map(({ date, accuracy }, index) => (
          <span
            key={date}
            className={index === last ? `${styles.dot} ${styles.dotLast}` : styles.dot}
            style={{ left: `${xPercent(index)}%`, bottom: `${yPercent(accuracy)}%` }}
          />
        ))}
      </div>
      <div className={styles.xLabels} aria-hidden="true">
        {labelIndexes.map((index) => (
          <span key={index}>{formatShortDate(points[index].date)}</span>
        ))}
      </div>
    </div>
  );
}

export function BarList({ items }: { items: ProfileMetric[] }) {
  if (items.length === 0) return <p className={styles.empty}>{text.categoriesEmpty}</p>;

  return (
    <ul className={styles.bars}>
      {items.map(({ id, name, accuracy }) => (
        <li key={id} className={styles.bar} data-tone={toneFor(accuracy)}>
          <div className={styles.barHead}>
            <span>{name}</span>
            <span className={styles.barValue}>{formatPercent(accuracy)}</span>
          </div>
          <div className={styles.barTrack} aria-hidden="true">
            <div className={styles.barFill} style={{ width: `${accuracy}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ContinentGrid({ items }: { items: ProfileMetric[] }) {
  if (items.length === 0) return <p className={styles.empty}>{text.continentsEmpty}</p>;

  return (
    <ul className={styles.continents}>
      {items.map(({ id, name, accuracy }) => (
        <li key={id} className={styles.continent} data-tone={toneFor(accuracy)}>
          <span className={styles.continentName}>{name}</span>
          <strong className={styles.continentValue}>{formatPercent(accuracy)}</strong>
        </li>
      ))}
    </ul>
  );
}

export function HistoryTable({ entries }: { entries: ProfileHistoryEntry[] }) {
  if (entries.length === 0) return <p className={styles.empty}>{text.historyEmpty}</p>;
  const { category, date, correct, points } = text.historyColumns;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{category}</th>
            <th scope="col">{date}</th>
            <th scope="col" className={styles.numeric}>
              {correct}
            </th>
            <th scope="col" className={styles.numeric}>
              {points}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <th scope="row" className={styles.rowTitle}>
                {entry.category}
              </th>
              <td className={styles.dateCell}>{formatPlayedAt(entry.playedAt)}</td>
              <td className={styles.numeric}>
                {entry.correct} / {entry.total}
              </td>
              <td className={`${styles.numeric} ${styles.points}`}>{formatNumber(entry.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BadgeGrid({ badges }: { badges: ProfileBadge[] }) {
  if (badges.length === 0) return <p className={styles.empty}>{text.badgesEmpty}</p>;

  return (
    <ul className={styles.badges}>
      {badges.map(({ id, name, description, unlocked, icon, progress }) => (
        <li key={id} className={unlocked ? `${styles.badge} ${styles.badgeUnlocked}` : styles.badge}>
          <div className={styles.badgeTop}>
            <span className={styles.badgeIcon}>
              <ProfileIcon name={unlocked ? icon : 'lock'} />
            </span>
            {unlocked ? (
              <span className={styles.badgeState}>{text.badgeUnlocked}</span>
            ) : (
              <span className={styles.badgeProgress}>
                <span className={styles.srOnly}>{text.badgeLocked}: </span>
                {progress ? `${formatNumber(progress.current)} / ${formatNumber(progress.target)}${progress.unit === '%' ? ' %' : ''}` : ''}
              </span>
            )}
          </div>
          <h3 className={styles.badgeName}>{name}</h3>
          <p className={styles.badgeDescription}>{description}</p>
        </li>
      ))}
    </ul>
  );
}

type ImproveItem = AreaToImprove & { href: string | null };

function ImproveList({ items, actionLabel, actionAria }: { items: ImproveItem[]; actionLabel: string; actionAria: (name: string) => string }) {
  return (
    <ul className={styles.improveList}>
      {items.map(({ id, name, accuracy, questions, href }) => (
        <li key={id} className={styles.improveItem} data-tone={toneFor(accuracy)}>
          <div className={styles.improveText}>
            <span className={styles.improveName}>{name}</span>
            <span className={styles.improveMeta}>{text.improveQuestions(questions)}</span>
          </div>
          <span className={styles.improveValue}>{formatPercent(accuracy)}</span>
          {href && (
            <Link href={href} className={styles.improveAction} aria-label={actionAria(name)}>
              {actionLabel} →
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ImprovePanel({ areas }: { areas: AreasToImprove }) {
  if (areas.categories.length === 0 && areas.continents.length === 0) {
    return <p className={styles.improveEmpty}>{text.improveEmpty(areas.minQuestions, areas.goodAccuracy)}</p>;
  }

  return (
    <div className={styles.improveGroups}>
      {areas.categories.length > 0 && (
        <div className={styles.improveGroup}>
          <h3 className={styles.improveGroupTitle}>{text.improveCategories}</h3>
          <ImproveList
            items={areas.categories.map((area) => ({
              ...area,
              href: area.gameModeId === null ? null : `/?mode=${area.gameModeId}`,
            }))}
            actionLabel={text.improvePlay}
            actionAria={text.improvePlayLabel}
          />
        </div>
      )}
      {areas.continents.length > 0 && (
        <div className={styles.improveGroup}>
          <h3 className={styles.improveGroupTitle}>{text.improveContinents}</h3>
          <ImproveList
            items={areas.continents.map((area) => ({ ...area, href: `/?continent=${area.id}` }))}
            actionLabel={text.improveChoose}
            actionAria={text.improveChooseLabel}
          />
        </div>
      )}
    </div>
  );
}