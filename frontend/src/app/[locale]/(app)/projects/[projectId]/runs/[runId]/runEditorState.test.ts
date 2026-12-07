import { describe, expect, it } from 'vitest';
import {
  addBugCounts,
  buildRows,
  countActiveFilters,
  deletedCaseRunCases,
  emptyFilter,
  failedWithoutBugs,
  filterRows,
  sameIdSet,
} from './runEditorState';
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

  it('finds included failed run cases without bugs and adds bug counts', () => {
    const list = [
      { ...rc(20, 1, 'failed'), bugs_count: 0 },
      { ...rc(21, 2, 'failed'), bugs_count: 1 },
      { ...rc(22, 3, 'passed'), bugs_count: 0 },
      rc(23, 4, 'failed'),
      { ...rc(24, 5, 'failed'), bugs_count: 0 },
    ];
    expect(failedWithoutBugs(list, new Set([1, 2, 3, 4])).map((r) => r.id)).toEqual([20, 23]);

    const updated = addBugCounts(list, [
      { test_run_case_id: 20 },
      { test_run_case_id: 21 },
      { test_run_case_id: null },
    ]);
    expect(updated.map((r) => r.bugs_count ?? 0)).toEqual([1, 2, 0, 0, 0]);
    expect(addBugCounts(list, [])).toBe(list);
  });

  it('lists run cases whose test case was deleted', () => {
    const withCase = (runCase: ApiTestRunCase, deletedAt: string | null) =>
      ({ ...runCase, test_case: { ...tc(runCase.test_case_id, 'x'), deleted_at: deletedAt } }) as ApiTestRunCase;
    const runCases = [
      withCase(rc(10, 1, 'failed'), '2026-12-07T03:57:51+00:00'),
      withCase(rc(11, 2, 'passed'), null),
      rc(12, 3, 'untested'),
    ];
    expect(deletedCaseRunCases(runCases).map((runCase) => runCase.id)).toEqual([10]);
  });
});
