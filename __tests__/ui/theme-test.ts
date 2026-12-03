import { describe, expect, it } from 'vitest';

import { applyTheme, getThemePref, resolveTheme, setThemePref } from '@/ui/theme';

describe('theme', () => {
  it('resolves "system" from the OS setting', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('stores the choice and writes the resolved theme and skin on <html>', () => {
    expect(getThemePref()).toBe('system');
    setThemePref('dark');
    expect(getThemePref()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.skin).toBe('studio');
  });

  it('ignores unknown stored values', () => {
    localStorage.setItem('synclist.theme', 'neon');
    localStorage.setItem('synclist.skin', 'nope');
    applyTheme();
    expect(getThemePref()).toBe('system');
    expect(document.documentElement.dataset.skin).toBe('studio');
  });
});
