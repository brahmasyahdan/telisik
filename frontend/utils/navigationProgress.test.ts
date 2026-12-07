import { describe, expect, it } from 'vitest';
import { normalizeTarget } from './navigationProgress';

describe('navigation progress', () => {
  it('compares targets without the locale prefix', () => {
    const base = 'http://app.test/id/projects/1/bugs';
    expect(normalizeTarget('/projects/1/bugs', base)).toBe('/projects/1/bugs');
    expect(normalizeTarget('/id/projects/1/bugs?q=x', base)).toBe('/projects/1/bugs?q=x');
    expect(normalizeTarget('/en', base)).toBe('/');
    expect(normalizeTarget('/identity', base)).toBe('/identity');
  });
});
