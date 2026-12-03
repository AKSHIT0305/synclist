import { useEffect, useSyncExternalStore } from 'react';

/**
 * Light/dark and skin. The choice is a per-device preference (localStorage); `data-theme` on
 * <html> always holds the resolved value ("light" | "dark") so the `dark:` variant and the
 * token overrides in tokens.css follow it, including "system" changes while the app is open.
 */

export type ThemePref = 'system' | 'light' | 'dark';
export type Skin = 'studio';

export const SKINS: readonly Skin[] = ['studio'];
const THEME_KEY = 'synclist.theme';
const SKIN_KEY = 'synclist.skin';
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: the choice lasts for this session only.
  }
}

export function getThemePref(): ThemePref {
  const v = read(THEME_KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

export function getSkin(): Skin {
  const v = read(SKIN_KEY);
  return SKINS.find((s) => s === v) ?? 'studio';
}

const darkQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
}

/** Writes data-theme / data-skin on <html>. Call once before the first render. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  root.dataset.theme = resolveTheme(getThemePref(), darkQuery()?.matches ?? false);
  root.dataset.skin = getSkin();
}

export function setThemePref(pref: ThemePref) {
  write(THEME_KEY, pref);
  applyTheme();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The stored preference, re-rendering when it changes. */
export function useThemePref(): ThemePref {
  return useSyncExternalStore(subscribe, getThemePref, () => 'system');
}

/** Keeps data-theme in step with the OS while the preference is "system". */
export function useSystemThemeSync() {
  useEffect(() => {
    const q = darkQuery();
    if (!q) return;
    const onChange = () => applyTheme();
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);
}
