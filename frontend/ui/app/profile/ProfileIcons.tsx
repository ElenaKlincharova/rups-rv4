import type { BadgeIcon } from '@/api/types';

const paths: Record<BadgeIcon | 'lock' | 'medal', React.ReactNode> = {
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  flame: <path d="M12 3c.5 3-3 4.5-3 8.5a3 3 0 0 0 6 0c0-1-.4-1.8-1-2.5 2.8 1 5 3.2 5 6.2A7 7 0 0 1 5 15.5C5 10 10 8 12 3Z" />,
  drop: <path d="M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3Z" />,
  flag: <path d="M6 21V4m0 1h11l-2 4 2 4H6" />,
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 1v4m-4 3h8m-7-3h6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="9" r="5" />
      <path d="m9 13.5-1.5 7L12 18l4.5 2.5-1.5-7" />
    </>
  ),
};

export function ProfileIcon({ name }: { name: BadgeIcon | 'lock' | 'medal' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}
