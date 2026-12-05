'use client';

import { useState } from 'react';
import { FloatingPanel } from '@meridiani/components';
import { gameText } from './gameText';
import type { Achievement } from './useAchievements';
import { ProfileIcon } from './profile/ProfileIcons';
import PointsAward from './PointsAward';
import styles from './AchievementAward.module.css';

const text = gameText.achievements;
const SPARKS = Array.from({ length: 8 }, (_, index) => index * 45);

type AchievementAwardProps = {
  achievements: Achievement[];
  xpGained: number;
};

const AchievementAward = ({ achievements, xpGained }: AchievementAwardProps) => {
  const [index, setIndex] = useState(0);
  const current = achievements[index];

  if (!current) return null;

  const isLevel = current.kind === 'level';

  return (
    <>
      <FloatingPanel position="top-right" priority="high" style={{ zIndex: 3 }}>
        <div key={index} className={styles.card} role="status" aria-live="polite">
          <span className={styles.icon}>
            <ProfileIcon name={isLevel ? 'medal' : current.icon} />
            {SPARKS.map((angle) => (
              <i key={angle} className={styles.spark} style={{ '--angle': `${angle}deg` } as React.CSSProperties} aria-hidden="true" />
            ))}
          </span>
          <div className={styles.body}>
            <span className={styles.eyebrow}>{isLevel ? text.levelUpEyebrow : text.badgeEyebrow}</span>
            <strong className={styles.title}>{isLevel ? text.levelUp(current.level, current.title) : current.name}</strong>
          </div>
          <button
            type="button"
            className={styles.close}
            aria-label={text.dismiss}
            onClick={() => setIndex((value) => value + 1)}
          >
            ×
          </button>
        </div>
      </FloatingPanel>
      {index === 0 && <PointsAward points={xpGained} unit={text.xpUnit} />}
    </>
  );
};

export default AchievementAward;
