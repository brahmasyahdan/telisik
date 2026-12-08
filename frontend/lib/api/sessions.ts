import { api } from './client';
import type {
  ApiAttachment,
  ApiConvertToCaseInput,
  ApiResource,
  ApiSession,
  ApiSessionEntry,
  ApiSessionEntryInput,
  ApiSessionEntryList,
  ApiSessionInput,
  ApiSessionQuery,
  Paginated,
} from '@/types/api';

export async function fetchSessions(projectId: number, query: ApiSessionQuery = {}) {
  return api.get<Paginated<ApiSession>>(`projects/${projectId}/sessions`, query);
}

export async function fetchSession(sessionId: number) {
  const res = await api.get<ApiResource<ApiSession>>(`sessions/${sessionId}`);
  return res.data;
}

export async function createSession(projectId: number, payload: ApiSessionInput & { title: string; charter: string }) {
  const res = await api.post<ApiResource<ApiSession>>(`projects/${projectId}/sessions`, payload);
  return res.data;
}

export async function updateSession(sessionId: number, payload: ApiSessionInput) {
  const res = await api.patch<ApiResource<ApiSession>>(`sessions/${sessionId}`, payload);
  return res.data;
}

export async function deleteSession(sessionId: number) {
  await api.delete<undefined>(`sessions/${sessionId}`);
}

/** Mulai / lanjutkan timer (`start`), jeda (`pause`), atau selesaikan (`complete`) sesi. */
export async function changeSessionTimer(sessionId: number, action: 'start' | 'pause' | 'complete') {
  const res = await api.post<ApiResource<ApiSession>>(`sessions/${sessionId}/${action}`);
  return res.data;
}

/**
 * Catatan sesi. Dengan `since` (nilai `meta.server_time` sebelumnya) hanya catatan yang berubah sejak
 * itu yang dikirim, termasuk yang dihapus (`is_deleted: true`).
 */
export async function fetchSessionEntries(sessionId: number, since?: string) {
  return api.get<ApiSessionEntryList>(`sessions/${sessionId}/entries`, since ? { since } : {});
}

export async function createSessionEntry(sessionId: number, payload: ApiSessionEntryInput & { body: string }) {
  const res = await api.post<ApiResource<ApiSessionEntry>>(`sessions/${sessionId}/entries`, payload);
  return res.data;
}

export async function updateSessionEntry(entryId: number, payload: ApiSessionEntryInput) {
  const res = await api.patch<ApiResource<ApiSessionEntry>>(`session-entries/${entryId}`, payload);
  return res.data;
}

export async function deleteSessionEntry(entryId: number) {
  await api.delete<undefined>(`session-entries/${entryId}`);
}

export async function uploadSessionEntryAttachments(entryId: number, files: File[]) {
  const form = new FormData();
  files.forEach((file) => form.append('files[]', file));
  const res = await api.post<ApiResource<ApiAttachment[]>>(`session-entries/${entryId}/attachments`, form);
  return res.data;
}

/** Jadikan catatan test case di folder yang dipilih; mengembalikan catatan yang sudah tertaut. */
export async function convertEntryToTestCase(entryId: number, payload: ApiConvertToCaseInput) {
  const res = await api.post<ApiResource<ApiSessionEntry>>(`session-entries/${entryId}/test-case`, payload);
  return res.data;
}
