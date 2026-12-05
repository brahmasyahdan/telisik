import type { ApiUserBrief } from './testRun';
import type { BugSeverityUid, BugStatusUid } from './bug';

export type ExternalLinkMode = 'create' | 'comment';
export type ExternalSyncState = 'pending' | 'synced' | 'failed';

export type ApiStatusMapRow = { external: string; status: BugStatusUid };

/** `App\Http\Resources\IssueTrackerConnectionResource` (hanya Manager). API token tidak pernah dikirim. */
export type ApiJiraConnection = {
  /** null = belum pernah disimpan (nilai bawaan) */
  id: number | null;
  provider: 'jira';
  is_enabled: boolean;
  is_configured: boolean;
  base_url: string | null;
  email: string | null;
  has_api_token: boolean;
  project_key: string | null;
  issue_type: string | null;
  severity_priority_map: Partial<Record<BugSeverityUid, string>>;
  status_map: ApiStatusMapRow[];
  webhook_url: string | null;
  webhook_secret: string | null;
  last_polled_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  updated_at: string | null;
};

export type ApiJiraConnectionInput = Partial<{
  is_enabled: boolean;
  base_url: string | null;
  email: string | null;
  /** kosong/null = token tersimpan tetap dipakai */
  api_token: string | null;
  project_key: string | null;
  issue_type: string | null;
  severity_priority_map: Partial<Record<BugSeverityUid, string>>;
  status_map: ApiStatusMapRow[];
  regenerate_webhook_secret: boolean;
}>;

export type ApiJiraTestResult =
  | {
      ok: true;
      account: string;
      project: { key: string; name: string };
      issue_types: string[];
      statuses: string[];
      priorities: string[];
      issue_type_valid: boolean | null;
    }
  | { ok: false; message: string };

export type ApiExternalIssue = {
  key: string;
  id: string | null;
  url: string | null;
  summary: string | null;
  status: string | null;
};

/** `App\Http\Resources\ExternalIssueLinkResource` */
export type ApiExternalLink = {
  id: number;
  provider?: 'jira';
  mode: ExternalLinkMode;
  external_key: string | null;
  external_url: string | null;
  external_status: string | null;
  sync_state: ExternalSyncState;
  include_attachments: boolean;
  uploaded_attachments_count: number;
  last_error: string | null;
  attempts: number;
  creator?: ApiUserBrief | null;
  last_synced_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiTrackerInfo = { provider: 'jira'; enabled: boolean; project_key: string | null };

export type ApiExternalLinks = { data: ApiExternalLink[]; meta: { tracker: ApiTrackerInfo } };
