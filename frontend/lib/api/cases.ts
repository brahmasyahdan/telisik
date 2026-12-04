import { api, request } from './client';
import type {
  ApiResource,
  ApiTestCase,
  ApiTestCaseInput,
  ApiTestCaseQuery,
  BulkCaseAction,
  Paginated,
} from '@/types/api';

export async function fetchFolderCases(folderId: number, query: ApiTestCaseQuery = {}) {
  return api.get<Paginated<ApiTestCase>>(`folders/${folderId}/cases`, query);
}

export async function fetchProjectCases(projectId: number, query: ApiTestCaseQuery = {}) {
  return api.get<Paginated<ApiTestCase>>(`projects/${projectId}/cases`, query);
}

export async function fetchCase(caseId: number) {
  const res = await api.get<ApiResource<ApiTestCase>>(`cases/${caseId}`);
  return res.data;
}

export async function createCase(folderId: number, payload: ApiTestCaseInput & { title: string }) {
  const res = await api.post<ApiResource<ApiTestCase>>(`folders/${folderId}/cases`, payload);
  return res.data;
}

export async function updateCase(caseId: number, payload: ApiTestCaseInput) {
  const res = await api.patch<ApiResource<ApiTestCase>>(`cases/${caseId}`, payload);
  return res.data;
}

export async function deleteCase(caseId: number) {
  await api.delete<undefined>(`cases/${caseId}`);
}

export async function duplicateCase(caseId: number) {
  const res = await api.post<ApiResource<ApiTestCase>>(`cases/${caseId}/duplicate`);
  return res.data;
}

export async function bulkCases(projectId: number, action: BulkCaseAction, ids: number[], folderId?: number) {
  return api.post<{ action: BulkCaseAction; affected: number }>(`projects/${projectId}/cases/bulk`, {
    action,
    ids,
    folder_id: folderId,
  });
}

export async function importCasesCsv(folderId: number, file: File) {
  const form = new FormData();
  form.append('file', file);
  return api.post<{ imported: number }>(`folders/${folderId}/cases/import`, form);
}

/** Unduh file lewat API (dengan token) lalu picu "save as" di browser. */
export async function downloadFromApi(path: string, fallbackName: string, query?: Record<string, string>) {
  const response = await request(path, { raw: true, query, headers: { Accept: '*/*' } });
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = match?.[1] || fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function exportCases(folderId: number, format: 'csv' | 'json') {
  await downloadFromApi(`folders/${folderId}/cases/export`, `test-cases.${format}`, { format });
}

export async function downloadCsvTemplate() {
  await downloadFromApi('test-cases/csv-template', 'telisik-test-cases-template.csv');
}
