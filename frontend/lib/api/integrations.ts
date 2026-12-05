import { api } from './client';
import type {
  ApiExternalIssue,
  ApiExternalLink,
  ApiExternalLinks,
  ApiJiraConnection,
  ApiJiraConnectionInput,
  ApiJiraTestResult,
  ApiResource,
  ExternalLinkMode,
} from '@/types/api';

/** Pengaturan Jira project (Manager). */
export async function fetchJiraConnection(projectId: number) {
  const res = await api.get<ApiResource<ApiJiraConnection>>(`projects/${projectId}/integrations/jira`);
  return res.data;
}

export async function saveJiraConnection(projectId: number, payload: ApiJiraConnectionInput) {
  const res = await api.put<ApiResource<ApiJiraConnection>>(`projects/${projectId}/integrations/jira`, payload);
  return res.data;
}

/** Test koneksi memakai isian form (belum disimpan) di atas pengaturan tersimpan. */
export async function testJiraConnection(projectId: number, payload: ApiJiraConnectionInput) {
  return api.post<ApiJiraTestResult>(`projects/${projectId}/integrations/jira/test`, payload);
}

/** Autocomplete issue Jira (key atau kata kunci). */
export async function searchJiraIssues(projectId: number, q: string, signal?: AbortSignal) {
  const res = await api.get<{ data: ApiExternalIssue[] }>(
    `projects/${projectId}/integrations/jira/issues`,
    { q },
    { signal }
  );
  return res.data;
}

export async function fetchBugExternalLinks(bugId: number) {
  return api.get<ApiExternalLinks>(`bugs/${bugId}/external-links`);
}

/** Kirim bug ke Jira (diproses di antrean; hasil awal berstatus `pending`). */
export async function pushBugToJira(
  bugId: number,
  payload: { mode: ExternalLinkMode; issue_key?: string; include_attachments?: boolean }
) {
  const res = await api.post<ApiResource<ApiExternalLink>>(`bugs/${bugId}/jira`, payload);
  return res.data;
}

export async function retryExternalLink(linkId: number) {
  const res = await api.post<ApiResource<ApiExternalLink>>(`external-links/${linkId}/retry`);
  return res.data;
}

export async function deleteExternalLink(linkId: number) {
  await api.delete<undefined>(`external-links/${linkId}`);
}
