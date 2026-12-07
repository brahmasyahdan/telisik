import { describe, expect, it } from 'vitest';
import { buildRows, countActiveFilters, emptyFilter, filterRows, sameIdSet } from './runEditorState';
import type { ApiTestCase, ApiTestRunCase } from '@/types/api';

const tc = (id: number, title: string, tagIds: number[] = []) =>
  ({
    id,
    title,
    external_id: null,
    tags: tagIds.map((t) => ({ id: t, name: `t${t}` })),
  }) as unknown as ApiTestCase;

const rc = (id: number, caseId: number, status: ApiTestRunCase['status'], assigneeId: number | null = null) =>
  ({
    id,
    test_case_id: caseId,
    status,
    assignee: assigneeId ? { id: assigneeId, name: 'u' } : null,
  }) as unknown as ApiTestRunCase;

describe('runEditorState', () => {
  const cases = [tc(1, 'Login sukses', [7]), tc(2, 'Logout'), tc(3, 'Reset sandi')];
  const runCases = new Map([
    [1, rc(10, 1, 'passed', 5)],
    [2, rc(11, 2, 'failed')],
  ]);

  it('builds rows using local inclusion state', () => {
    const rows = buildRows(cases, runCases, new Set([1, 3]));
    expect(rows.map((r) => [r.testCase.id, r.runCase?.id ?? null, r.isIncluded])).toEqual([
      [1, 10, true],
      [2, 11, false],
      [3, null, true],
    ]);
  });

  it('filters by search, tag, status and assignee', () => {
    const rows = buildRows(cases, runCases, new Set([1, 2, 3]));
    expect(filterRows(rows, { ...emptyFilter, search: 'log' }, null).map((r) => r.testCase.id)).toEqual([1, 2]);
    expect(filterRows(rows, { ...emptyFilter, tagIds: [7] }, null).map((r) => r.testCase.id)).toEqual([1]);
    expect(filterRows(rows, { ...emptyFilter, statuses: ['failed'] }, null).map((r) => r.testCase.id)).toEqual([2]);
    expect(filterRows(rows, { ...emptyFilter, assignee: 'me' }, 5).map((r) => r.testCase.id)).toEqual([1]);
    expect(filterRows(rows, { ...emptyFilter, assignee: 'null' }, 5).map((r) => r.testCase.id)).toEqual([2]);
  });

  it('counts active filters and compares id sets', () => {
    expect(countActiveFilters(emptyFilter)).toBe(0);
    expect(countActiveFilters({ search: 'a', statuses: ['passed'], tagIds: [1], assignee: 'me' })).toBe(4);
    expect(sameIdSet(new Set([1, 2]), new Set([2, 1]))).toBe(true);
    expect(sameIdSet(new Set([1, 2]), new Set([1, 3]))).toBe(false);
  });
});
