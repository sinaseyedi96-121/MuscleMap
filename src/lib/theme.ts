/**
 * Appearance: follow the device ("auto") or stay light or dark. The choice is kept in localStorage; index.html applies
 * it before the first paint with the same key and rules, so the page never flashes in the wrong colors.
 */
import { useSyncExternalStore } from 'react';

export const THEME_CHOICES = ['auto', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = 'light' | 'dark';

const KEY = 'musclemap.theme';
/** Browser bar color, the same as --header-bg / --bg. */
const BAR: Record<Theme, string> = { light: '#ffffff', dark: '#0f1115' };

const deviceLight = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

export function resolveTheme(choice: ThemeChoice, light: boolean): Theme {
  return choice === 'auto' ? (light ? 'light' : 'dark') : choice;
}

function read(): ThemeChoice {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

let choice: ThemeChoice = typeof window === 'undefined' ? 'auto' : read();
const listeners = new Set<() => void>();
const themeNow = (): Theme => resolveTheme(choice, Boolean(deviceLight?.matches));

function apply(): void {
  const theme = themeNow();
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme]);
  listeners.forEach((l) => l());
}

export function setThemeChoice(next: ThemeChoice): void {
  choice = next;
  try {
    if (next === 'auto') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
  apply();
}

/** Applies the saved choice and follows the device and other tabs. Call once at startup. */
export function startTheme(): void {
  apply();
  deviceLight?.addEventListener('change', apply);
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    choice = read();
    apply();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, () => choice, () => 'auto');
export const useTheme = (): Theme => useSyncExternalStore(subscribe, themeNow, () => 'dark');
