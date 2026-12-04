'use client';

import PageHeader from './PageHeader';
import { useAuth } from './AuthProvider';
import { gameText } from './gameText';
import styles from './pages.module.css';

export default function ProfilePage() {
  const { user, logout, openAuthDialog } = useAuth();
  const text = gameText.profilePage;

  if (!user) {
    return (
      <>
        <PageHeader eyebrow={text.eyebrow} title={text.guestTitle} description={text.guestDescription} />
        <section className={styles.card}>
          <button type="button" className={styles.primaryButton} onClick={openAuthDialog}>
            {gameText.auth.openLabel}
          </button>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow={text.eyebrow} title={text.title} />
      <section className={styles.card}>
        <div className={styles.profileHead}>
          <span className={styles.avatar} aria-hidden="true">
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <strong className={styles.profileName}>{user.username}</strong>
        </div>
        <dl className={styles.details}>
          <div>
            <dt>{text.emailLabel}</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>{text.memberSinceLabel}</dt>
            <dd>{new Date(user.createdAt).toLocaleDateString('sl-SI')}</dd>
          </div>
        </dl>
        <button type="button" className={styles.secondaryButton} onClick={logout}>
          {gameText.auth.logoutLabel}
        </button>
      </section>
    </>
  );
}
