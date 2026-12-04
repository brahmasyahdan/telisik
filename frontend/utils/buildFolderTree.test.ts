/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { describe, it, expect } from 'vitest';
import { buildFolderTree } from './buildFolderTree';
import type { FolderType } from '@/types/folder';

function folder(id: number, parentId: number | null, position = 0): FolderType {
  return {
    id,
    name: `folder-${id}`,
    description: null,
    project_id: 1,
    parent_id: parentId,
    position,
    cases_count: id,
    created_at: null,
    updated_at: null,
  };
}

describe('buildFolderTree', () => {
  it('returns an empty array when input is empty', () => {
    expect(buildFolderTree([])).toEqual([]);
  });

  it('builds a single root node', () => {
    const tree = buildFolderTree([folder(1, null)]);
    expect(tree.length).toBe(1);
    expect(tree[0].id).toBe('1');
    expect(tree[0].casesCount).toBe(1);
    expect(tree[0].children).toEqual([]);
  });

  it('builds nested levels regardless of input order', () => {
    const tree = buildFolderTree([folder(3, 2), folder(2, 1), folder(1, null)]);
    expect(tree.length).toBe(1);
    expect(tree[0]!.children![0].id).toBe('2');
    expect(tree[0]!.children![0].children![0].id).toBe('3');
  });

  it('orders siblings by position then id', () => {
    const tree = buildFolderTree([folder(1, null, 2), folder(2, null, 1), folder(3, null, 1)]);
    expect(tree.map((n) => n.id)).toEqual(['2', '3', '1']);
  });

  it('treats folders with a missing parent as roots', () => {
    const tree = buildFolderTree([folder(5, 99)]);
    expect(tree.map((n) => n.id)).toEqual(['5']);
  });
});
