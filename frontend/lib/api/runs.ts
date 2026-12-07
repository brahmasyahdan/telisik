import { api } from './client';
import { downloadFromApi } from './cases';
import type {
  ApiAttachment,
  ApiAutoBug,
  ApiDashboard,
  ApiResource,
  ApiRunCaseQuery,
  ApiRunProgress,
  ApiTestRun,
  ApiTestRunCase,
  ApiTestRunInput,
  ApiTestRunResult,
  Paginated,
  RunCaseStatusUid,
  RunStatusUid,
} from '@/types/api';

export async function fetchRuns(
  projectId: number,
  query: { q?: string; status?: RunStatusUid[]; page?: number; per_page?: number } = {}
) {
  return api.get<Paginated<ApiTestRun>>(`projects/${projectId}/runs`, query);
}

export async function fetchRun(runId: number) {
  const res = await api.get<ApiResource<ApiTestRun>>(`runs/${runId}`);
  return res.data;
}

export async function createRun(projectId: number, payload: ApiTestRunInput & { name: string }) {
  const res = await api.post<ApiResource<ApiTestRun>>(`projects/${projectId}/runs`, payload);
  return res.data;
}

export async function updateRun(runId: number, payload: ApiTestRunInput) {
  const res = await api.patch<ApiResource<ApiTestRun>>(`runs/${runId}`, payload);
  return res.data;
}

export async function deleteRun(runId: number) {
  await api.delete<undefined>(`runs/${runId}`);
}

export async function fetchRunProgress(runId: number) {
  return api.get<ApiRunProgress>(`runs/${runId}/progress`);
}

/** Semua run case (maks 5000) — cukup untuk satu run. */
export async function fetchRunCases(runId: number, query: ApiRunCaseQuery = {}) {
  return api.get<Paginated<ApiTestRunCase>>(`runs/${runId}/cases`, { per_page: 5000, ...query });
}

export async function syncRunCases(runId: number, caseIds: number[]) {
  return api.put<{ added: number; removed: number }>(`runs/${runId}/cases`, { case_ids: caseIds });
}

export async function assignRunCases(runId: number, runCaseIds: number[], assigneeId: number | null) {
  return api.patch<{ affected: number }>(`runs/${runId}/cases/assignee`, {
    run_case_ids: runCaseIds,
    assignee_id: assigneeId,
  });
}

/** `auto_bugs`: bug yang dibuat otomatis (bila diaktifkan di pengaturan project). */
export async function bulkRecordResults(runId: number, runCaseIds: number[], status: RunCaseStatusUid) {
  return api.post<{ affected: number; auto_bugs: ApiAutoBug[] }>(`runs/${runId}/results`, {
    run_case_ids: runCaseIds,
    status,
  });
}

export async function fetchRunCase(runCaseId: number) {
  const res = await api.get<ApiResource<ApiTestRunCase>>(`run-cases/${runCaseId}`);
  return res.data;
}

/** Hasil yang baru dicatat beserta bug yang dibuat otomatis (bila diaktifkan). */
export type ApiRecordedResult = ApiTestRunResult & { auto_bugs: ApiAutoBug[] };

export async function recordResult(
  runCaseId: number,
  payload: { status: RunCaseStatusUid; duration_seconds?: number | null; note?: string | null }
) {
  const res = await api.post<ApiResource<ApiTestRunResult> & { meta?: { auto_bugs?: ApiAutoBug[] } }>(
    `run-cases/${runCaseId}/results`,
    payload
  );
  return { ...res.data, auto_bugs: res.meta?.auto_bugs ?? [] } as ApiRecordedResult;
}

export async function uploadRunCaseAttachments(runCaseId: number, files: File[]) {
  const form = new FormData();
  files.forEach((file) => form.append('files[]', file));
  const res = await api.post<ApiResource<ApiAttachment[]>>(`run-cases/${runCaseId}/attachments`, form);
  return res.data;
}

export async function fetchCaseHistory(caseId: number) {
  const res = await api.get<ApiResource<ApiTestRunResult[]>>(`cases/${caseId}/history`);
  return res.data;
}

export async function exportRun(runId: number, format: 'csv' | 'json' | 'junit') {
  const ext = format === 'junit' ? 'xml' : format;
  await downloadFromApi(`runs/${runId}/export`, `test-run.${ext}`, { format });
}

export async function fetchDashboard(projectId: number) {
  return api.get<ApiDashboard>(`projects/${projectId}/dashboard`);
}
