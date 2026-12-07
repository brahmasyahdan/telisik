import { describe, expect, it } from 'vitest';
import { isKeySelected, toggleKey } from './selection';

describe('selection helpers', () => {
  it('checks keys including the "all" selection', () => {
    expect(isKeySelected('all', 3)).toBe(true);
    expect(isKeySelected(new Set([1, 2]), 2)).toBe(true);
    expect(isKeySelected(new Set(['2']), 2)).toBe(true);
    expect(isKeySelected(new Set([1]), 2)).toBe(false);
  });

  it('toggles keys and expands "all"', () => {
    expect(Array.from(toggleKey(new Set([1]), 2, true, [1, 2, 3]) as Set<number>)).toEqual([1, 2]);
    expect(Array.from(toggleKey(new Set(['1', 2]), 1, false, [1, 2, 3]) as Set<number>)).toEqual([2]);
    expect(Array.from(toggleKey('all', 2, false, [1, 2, 3]) as Set<number>)).toEqual([1, 3]);
  });
});
