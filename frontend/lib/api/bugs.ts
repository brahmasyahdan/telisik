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

/** Bug yang dibuat dari run case. */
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
