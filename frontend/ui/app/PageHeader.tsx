import type { ReactNode } from 'react';
import styles from './pages.module.css';

type PageHeaderProps = { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode };

export default function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      <h1 className={styles.title}>{title}</h1>
      {description && <p className={styles.description}>{description}</p>}
    </header>
  );
}
