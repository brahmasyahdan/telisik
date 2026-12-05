import { describe, expect, it } from 'vitest';
import { pickMessages, toCamelCase } from './messages';

describe('pickMessages', () => {
  it('converts snake_case keys to camelCase', () => {
    expect(toCamelCase('steps_to_reproduce')).toBe('stepsToReproduce');
    expect(toCamelCase('status')).toBe('status');
  });

  it('reads every key from the translator', () => {
    const messages = pickMessages((key) => `t:${key}`, ['bug_list', 'save'] as const);
    expect(messages).toEqual({ bugList: 't:bug_list', save: 't:save' });
  });
});
