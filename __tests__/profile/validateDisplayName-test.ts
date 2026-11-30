import { describe, expect, it } from 'vitest';

import { centerSquare } from '@/features/profile/resizeImage';
import { validateDisplayName } from '@/features/profile/validateDisplayName';
import { initialsOf } from '@/ui/initials';

describe('validateDisplayName', () => {
  it('trims and collapses whitespace', () => {
    expect(validateDisplayName('  Riya   Sharma ')).toEqual({ ok: true, value: 'Riya Sharma' });
  });

  it('rejects empty names', () => {
    expect(validateDisplayName('   ')).toEqual({ ok: false, error: 'Please enter your name' });
  });

  it('enforces the 60 character database limit', () => {
    expect(validateDisplayName('a'.repeat(60)).ok).toBe(true);
    expect(validateDisplayName('a'.repeat(61)).ok).toBe(false);
  });
});

describe('initialsOf', () => {
  it('uses first and last initials', () => {
    expect(initialsOf('riya sharma')).toBe('RS');
    expect(initialsOf('Ana Maria de la Cruz')).toBe('AC');
    expect(initialsOf('Akshit')).toBe('A');
    expect(initialsOf('   ')).toBe('?');
  });
});

describe('centerSquare', () => {
  it('crops landscape and portrait images to a centered square', () => {
    expect(centerSquare(1200, 800)).toEqual({ sx: 200, sy: 0, side: 800 });
    expect(centerSquare(600, 1000)).toEqual({ sx: 0, sy: 200, side: 600 });
    expect(centerSquare(512, 512)).toEqual({ sx: 0, sy: 0, side: 512 });
  });
});
