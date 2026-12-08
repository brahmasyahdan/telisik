import { describe, expect, it } from 'vitest';
import { flattenFolders } from './folderOptions';
import type { ApiFolder } from '@/types/api';

const folder = (id: number, parent_id: number | null, position: number) =>
  ({ id, parent_id, position, name: `F${id}` }) as ApiFolder;

describe('flattenFolders', () => {
  it('mengurutkan folder sebagai pohon beserta kedalamannya', () => {
    const result = flattenFolders([folder(3, 1, 1), folder(1, null, 0), folder(2, 1, 0), folder(4, null, 1)]);
    expect(result.map(({ folder: f, depth }) => [f.id, depth])).toEqual([
      [1, 0],
      [2, 1],
      [3, 1],
      [4, 0],
    ]);
  });
});
