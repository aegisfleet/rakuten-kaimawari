export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'rakuten-kaimawari-theme-v1';

export function getSavedTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(mode: ThemeMode = getSavedTheme()): void {
  if (typeof document === 'undefined') return;
  const isDark = resolveIsDark(mode);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.dataset.theme = mode;
}

export function setThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  applyTheme(mode);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('themechange', { detail: { mode } }));
  }
}

export function cycleThemeMode(): ThemeMode {
  const current = getSavedTheme();
  const next: ThemeMode =
    current === 'system' ? 'light' : current === 'light' ? 'dark' : 'system';
  setThemeMode(next);
  return next;
}
