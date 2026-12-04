import { describe, it, expect } from 'vitest';
import en from './en.json';
import id from './id.json';

function getAllKeys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [];
  return Object.entries(obj as Record<string, unknown>).flatMap(([key, value]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return getAllKeys(value, fullKey);
    }
    return [fullKey];
  });
}

describe('Locale message keys consistency', () => {
  it('id has the same keys as en', () => {
    expect(getAllKeys(id)).toEqual(getAllKeys(en));
  });

  it('has no empty translations', () => {
    for (const [name, data] of Object.entries({ en, id })) {
      const empty = getAllKeys(data).filter((key) => {
        const value = key.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown>)[k], data);
        return typeof value !== 'string' || value.trim() === '';
      });
      expect(empty, name).toEqual([]);
    }
  });
});
