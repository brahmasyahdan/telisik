import type { ApiAutoBug, ApiTestCase, ApiTestRunCase, RunCaseStatusUid } from '@/types/api';
import type { RunCaseRow } from '@/types/run';

export type RunCaseFilter = {
  search: string;
  statuses: RunCaseStatusUid[];
  tagIds: number[];
  /** '' = semua, 'me' = saya, 'null' = belum di-assign, atau id user */
  assignee: string;
};

export const emptyFilter: RunCaseFilter = { search: '', statuses: [], tagIds: [], assignee: '' };

export function countActiveFilters(filter: RunCaseFilter): number {
  return (
    (filter.search ? 1 : 0) +
    (filter.statuses.length > 0 ? 1 : 0) +
    (filter.tagIds.length > 0 ? 1 : 0) +
    (filter.assignee ? 1 : 0)
  );
}

/** Gabungkan case di folder dengan run case tersimpan dan status inklusi lokal. */
export function buildRows(
  cases: ApiTestCase[],
  runCasesByCaseId: Map<number, ApiTestRunCase>,
  includedIds: Set<number>
): RunCaseRow[] {
  return cases.map((testCase) => ({
    testCase,
    runCase: runCasesByCaseId.get(testCase.id) ?? null,
    isIncluded: includedIds.has(testCase.id),
  }));
}

/**
 * Run case yang test case-nya sudah dihapus (soft delete). Test case itu tidak lagi ada di folder
 * mana pun, jadi editor menampilkannya terpisah agar tetap terlihat dan bisa dikeluarkan dari run.
 */
export function deletedCaseRunCases(runCases: ApiTestRunCase[]): ApiTestRunCase[] {
  return runCases.filter((runCase) => Boolean(runCase.test_case?.deleted_at));
}

/** Filter sisi klien atas baris folder yang sedang tampil. */
export function filterRows(rows: RunCaseRow[], filter: RunCaseFilter, myUserId: number | null): RunCaseRow[] {
  const term = filter.search.trim().toLowerCase();
  const needsRunCase = filter.statuses.length > 0 || filter.assignee !== '';

  return rows.filter(({ testCase, runCase, isIncluded }) => {
    if (term) {
      const haystack = `${testCase.title} ${testCase.external_id ?? ''}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    if (filter.tagIds.length > 0 && !(testCase.tags ?? []).some((tag) => filter.tagIds.includes(tag.id))) {
      return false;
    }
    if (!needsRunCase) return true;
    if (!isIncluded || !runCase) return false;
    if (filter.statuses.length > 0 && !filter.statuses.includes(runCase.status)) return false;
    if (filter.assignee) {
      const assigneeId = runCase.assignee?.id ?? null;
      if (filter.assignee === 'null') return assigneeId === null;
      const wanted = filter.assignee === 'me' ? myUserId : Number(filter.assignee);
      return assigneeId !== null && assigneeId === wanted;
    }
    return true;
  });
}

export function sameIdSet(a: Set<number>, b: Set<number>): boolean {
  if (a.size !== b.size) return false;
  for (const id of Array.from(a)) {
    if (!b.has(id)) return false;
  }
  return true;
}

/** Run case tersimpan berstatus Failed yang belum punya bug (kandidat "buat bug massal"). */
export function failedWithoutBugs(runCases: ApiTestRunCase[], includedCaseIds: Set<number>): ApiTestRunCase[] {
  return runCases.filter(
    (runCase) =>
      runCase.status === 'failed' && (runCase.bugs_count ?? 0) === 0 && includedCaseIds.has(runCase.test_case_id)
  );
}

/** Tambah jumlah bug run case untuk bug yang baru dibuat (manual massal atau otomatis). */
export function addBugCounts(
  runCases: ApiTestRunCase[],
  bugs: Pick<ApiAutoBug, 'test_run_case_id'>[]
): ApiTestRunCase[] {
  const added = new Map<number, number>();
  bugs.forEach((bug) => {
    if (bug.test_run_case_id !== null) added.set(bug.test_run_case_id, (added.get(bug.test_run_case_id) ?? 0) + 1);
  });
  if (added.size === 0) return runCases;
  return runCases.map((runCase) =>
    added.has(runCase.id)
      ? { ...runCase, bugs_count: (runCase.bugs_count ?? 0) + (added.get(runCase.id) ?? 0) }
      : runCase
  );
}

/** Event yang dikirim panel detail run case setelah hasil dicatat, agar editor ikut diperbarui. */
export const RUN_CASE_UPDATED_EVENT = 'telisik:run-case-updated';
/** Perubahan run case dari panel detail: status baru dan/atau jumlah bug tertaut. */
export type RunCaseUpdatedDetail = { runCaseId: number; status?: RunCaseStatusUid; bugsCount?: number };

export function emitRunCaseUpdated(detail: RunCaseUpdatedDetail) {
  window.dispatchEvent(new CustomEvent<RunCaseUpdatedDetail>(RUN_CASE_UPDATED_EVENT, { detail }));
}
