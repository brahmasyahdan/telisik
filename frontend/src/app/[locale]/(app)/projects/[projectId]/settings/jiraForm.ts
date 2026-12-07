import type { ApiJiraConnection, ApiJiraConnectionInput, ApiStatusMapRow, BugSeverityUid } from '@/types/api';

export const SEVERITY_KEYS: BugSeverityUid[] = ['critical', 'major', 'minor', 'trivial'];

export type JiraFormState = {
  is_enabled: boolean;
  base_url: string;
  email: string;
  /** Kosong = pakai token tersimpan */
  api_token: string;
  project_key: string;
  issue_type: string;
  severity_priority_map: Record<BugSeverityUid, string>;
  status_map: ApiStatusMapRow[];
};

export const emptyJiraForm: JiraFormState = {
  is_enabled: false,
  base_url: '',
  email: '',
  api_token: '',
  project_key: '',
  issue_type: '',
  severity_priority_map: { critical: '', major: '', minor: '', trivial: '' },
  status_map: [],
};

export function formFromConnection(connection: ApiJiraConnection): JiraFormState {
  return {
    is_enabled: connection.is_enabled,
    base_url: connection.base_url ?? '',
    email: connection.email ?? '',
    api_token: '',
    project_key: connection.project_key ?? '',
    issue_type: connection.issue_type ?? '',
    severity_priority_map: Object.fromEntries(
      SEVERITY_KEYS.map((key) => [key, connection.severity_priority_map[key] ?? ''])
    ) as Record<BugSeverityUid, string>,
    status_map: connection.status_map.map((row) => ({ ...row })),
  };
}

/** Payload simpan/test: string di-trim, kosong = null, token kosong tidak dikirim, baris mapping kosong dibuang. */
export function toJiraPayload(form: JiraFormState): ApiJiraConnectionInput {
  const text = (value: string) => value.trim() || null;
  const payload: ApiJiraConnectionInput = {
    is_enabled: form.is_enabled,
    base_url: text(form.base_url),
    email: text(form.email),
    project_key: text(form.project_key)?.toUpperCase() ?? null,
    issue_type: text(form.issue_type),
    severity_priority_map: Object.fromEntries(
      SEVERITY_KEYS.map((key) => [key, form.severity_priority_map[key].trim()])
    ) as Record<BugSeverityUid, string>,
    status_map: form.status_map
      .map((row) => ({ external: row.external.trim(), status: row.status }))
      .filter((row) => row.external !== ''),
  };
  if (form.api_token.trim() !== '') {
    payload.api_token = form.api_token.trim();
  }
  return payload;
}

export function isJiraFormDirty(initial: JiraFormState, current: JiraFormState): boolean {
  return JSON.stringify(toJiraPayload(initial)) !== JSON.stringify(toJiraPayload(current));
}
