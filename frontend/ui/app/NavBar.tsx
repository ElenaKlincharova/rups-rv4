'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { gameText } from './gameText';
import { useAuth } from './AuthProvider';
import styles from './NavBar.module.css';

const isActive = (href: string, pathname: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5c1.2-4 4-6 7.5-6s6.3 2 7.5 6" />
  </svg>
);

export const BrandMark = () => (
  <Link href="/" className={styles.brand}>
    <span className={styles.brandIcon} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
      </svg>
    </span>
    <span className={styles.brandText}>
      <span className={styles.brandName}>{gameText.nav.brandName}</span>
      <span className={styles.brandTagline}>{gameText.nav.brandTagline}</span>
    </span>
  </Link>
);

type NavLinksProps = {
  variant?: 'bar' | 'floating';
};

export function NavLinks({ variant = 'bar' }: NavLinksProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const items = [
    { href: '/', label: gameText.nav.home },
    { href: '/daily', label: gameText.nav.daily },
    { href: '/leaderboard', label: gameText.nav.leaderboard },
    { href: '/profile', label: user?.username ?? gameText.nav.profile, icon: <UserIcon /> },
  ];

  return (
    <nav
      aria-label={gameText.nav.label}
      className={[styles.pill, variant === 'floating' && styles.floating].filter(Boolean).join(' ')}
    >
      {items.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          className={styles.link}
          aria-current={isActive(href, pathname) ? 'page' : undefined}
        >
          {icon}
          <span className={icon ? styles.profileLabel : undefined}>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function TopBar() {
  return (
    <header className={styles.bar}>
      <BrandMark />
      <NavLinks />
    </header>
  );
}
