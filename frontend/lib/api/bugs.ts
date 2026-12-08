import { api } from './client';
import type { ApiAttachment, ApiBug, ApiBugDraft, ApiBugInput, ApiBugQuery, ApiResource, Paginated } from '@/types/api';

export async function fetchBugs(projectId: number, query: ApiBugQuery = {}) {
  const { is_public, ...rest } = query;
  return api.get<Paginated<ApiBug>>(`projects/${projectId}/bugs`, {
    ...rest,
    is_public: is_public === undefined ? undefined : is_public ? 1 : 0,
  });
}

export async function fetchBug(bugId: number) {
  const res = await api.get<ApiResource<ApiBug>>(`bugs/${bugId}`);
  return res.data;
}

export async function createBug(projectId: number, payload: ApiBugInput & { title: string }) {
  const res = await api.post<ApiResource<ApiBug>>(`projects/${projectId}/bugs`, payload);
  return res.data;
}

export async function updateBug(bugId: number, payload: ApiBugInput) {
  const res = await api.patch<ApiResource<ApiBug>>(`bugs/${bugId}`, payload);
  return res.data;
}

export async function deleteBug(bugId: number) {
  await api.delete<undefined>(`bugs/${bugId}`);
}

export async function uploadBugAttachments(bugId: number, files: File[]) {
  const form = new FormData();
  files.forEach((file) => form.append('files[]', file));
  const res = await api.post<ApiResource<ApiAttachment[]>>(`bugs/${bugId}/attachments`, form);
  return res.data;
}

/** Bug yang tertaut ke run case (dibuat dari sana atau ditautkan kemudian). */
export async function fetchRunCaseBugs(runCaseId: number) {
  const res = await api.get<ApiResource<ApiBug[]>>(`run-cases/${runCaseId}/bugs`);
  return res.data;
}

/** Isian awal form bug dari run case (belum disimpan). */
export async function fetchRunCaseBugDraft(runCaseId: number) {
  const res = await api.get<ApiResource<ApiBugDraft>>(`run-cases/${runCaseId}/bugs/draft`);
  return res.data;
}

/** Buat bug dari run case; lampiran bukti ikut disalin kecuali `copy_attachments: false`. */
export async function createBugFromRunCase(runCaseId: number, payload: ApiBugInput & { copy_attachments?: boolean }) {
  const res = await api.post<ApiResource<ApiBug>>(`run-cases/${runCaseId}/bugs`, payload);
  return res.data;
}

/** Tautkan bug yang sudah ada ke run case; mengembalikan daftar bug run case. */
export async function linkBugToRunCase(runCaseId: number, bugId: number) {
  const res = await api.post<ApiResource<ApiBug[]>>(`run-cases/${runCaseId}/bugs/link`, { bug_id: bugId });
  return res.data;
}

/** Lepas tautan bug dari run case (tautan asal tidak dapat dilepas). */
export async function unlinkBugFromRunCase(runCaseId: number, bugId: number) {
  await api.delete<undefined>(`run-cases/${runCaseId}/bugs/${bugId}`);
}

/** Buat bug (isi otomatis) untuk run case Failed yang belum punya bug. */
export async function createBugsForFailures(runId: number, runCaseIds?: number[]) {
  return api.post<{ data: ApiBug[]; meta: { skipped: number } }>(
    `runs/${runId}/bugs`,
    runCaseIds ? { run_case_ids: runCaseIds } : {}
  );
}

/** Isian awal form bug dari catatan sesi exploratory (belum disimpan). */
export async function fetchSessionEntryBugDraft(entryId: number) {
  const res = await api.get<ApiResource<ApiBugDraft>>(`session-entries/${entryId}/bugs/draft`);
  return res.data;
}

/** Buat bug dari catatan sesi; lampiran catatan ikut disalin kecuali `copy_attachments: false`. */
export async function createBugFromSessionEntry(
  entryId: number,
  payload: ApiBugInput & { copy_attachments?: boolean }
) {
  const res = await api.post<ApiResource<ApiBug>>(`session-entries/${entryId}/bugs`, payload);
  return res.data;
}
