import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'meridiani-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

const readStoredTheme = (): Theme | null => {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
};

const systemTheme = (): Theme =>
  typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';


export const getTheme = (): Theme => {
  const attribute = document.documentElement.dataset.theme;
  return isTheme(attribute) ? attribute : systemTheme();
};

const syncAttributeFromStorage = () => {
  const stored = readStoredTheme();
  if (stored) {
    document.documentElement.dataset.theme = stored;
  } else {
    delete document.documentElement.dataset.theme;
  }
};

const notify = () => listeners.forEach((listener) => listener());

let initialised = false;
const initialise = () => {
  if (initialised) return;
  initialised = true;
  syncAttributeFromStorage();
  notify();
};

export const setTheme = (theme: Theme) => {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
  }
  document.documentElement.dataset.theme = theme;
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const media = window.matchMedia?.(DARK_QUERY);
  media?.addEventListener('change', listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    syncAttributeFromStorage();
    listener();
  };
  window.addEventListener('storage', onStorage);

  return () => {
    listeners.delete(listener);
    media?.removeEventListener('change', listener);
    window.removeEventListener('storage', onStorage);
  };
};

const getServerTheme = (): Theme => 'light';

export const useTheme = () => {
  const theme = useSyncExternalStore(subscribe, getTheme, getServerTheme);

  useEffect(initialise, []);

  const toggleTheme = useCallback(() => setTheme(getTheme() === 'dark' ? 'light' : 'dark'), []);

  return { theme, setTheme, toggleTheme };
};
