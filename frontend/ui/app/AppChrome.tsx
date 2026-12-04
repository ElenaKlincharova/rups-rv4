'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@meridiani/components';
import { gameText } from './gameText';
import { TopBar } from './NavBar';
import styles from './AppChrome.module.css';

export default function AppChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/') return children;

  return (
    <div className={styles.page}>
      <TopBar />
      <main className={styles.content}>{children}</main>
      <div className={styles.themeSlot}>
        <ThemeToggle label={gameText.controls.themeToggleLabel} />
      </div>
    </div>
  );
}
