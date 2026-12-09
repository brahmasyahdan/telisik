import { describe, expect, it } from 'vitest';
import { navKeyFromPath } from './projectNav';

describe('navKeyFromPath', () => {
  it('maps project paths to menu keys', () => {
    expect(navKeyFromPath('/projects/1/home')).toBe('home');
    expect(navKeyFromPath('/projects/1/folders/3/cases/9')).toBe('cases');
    expect(navKeyFromPath('/projects/1/runs/2/cases/5')).toBe('runs');
    expect(navKeyFromPath('/projects/12/bugs/new')).toBe('bugs');
    expect(navKeyFromPath('/projects/1/sessions/4')).toBe('sessions');
    expect(navKeyFromPath('/projects/1/reports/saved/2')).toBe('reports');
    expect(navKeyFromPath('/projects/1/members')).toBe('members');
    expect(navKeyFromPath('/projects/1/settings')).toBe('settings');
    expect(navKeyFromPath('/projects/1')).toBe('home');
    expect(navKeyFromPath('/projects/1/unknown')).toBe('home');
  });
});
