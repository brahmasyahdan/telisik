import { describe, expect, it } from 'vitest';
import { mobilePaneState } from './mobilePane';

describe('mobilePaneState', () => {
  const detail = '/cases/\\d+$';

  it('shows only the detail pane with a back path when the detail route is open', () => {
    expect(mobilePaneState('/projects/1/runs/2/cases/5', detail, false)).toEqual({
      showLeft: false,
      showRight: true,
      backPath: '/projects/1/runs/2',
    });
  });

  it('keeps the list segment when the pattern only matches the id', () => {
    expect(mobilePaneState('/projects/1/folders/3/cases/9', '(?<=/cases)/\\d+$', true).backPath).toBe(
      '/projects/1/folders/3/cases'
    );
  });

  it('shows the list pane (or both when stacking) otherwise', () => {
    expect(mobilePaneState('/projects/1/runs/2', detail, false)).toEqual({
      showLeft: true,
      showRight: false,
      backPath: null,
    });
    expect(mobilePaneState('/projects/1/folders/3/cases', detail, true)).toEqual({
      showLeft: true,
      showRight: true,
      backPath: null,
    });
  });

  it('stacks both panes when no pattern is given', () => {
    expect(mobilePaneState('/x', undefined, false)).toEqual({ showLeft: true, showRight: true, backPath: null });
  });
});
