import type { ApiUser } from './user';
import type { ApiTag } from './project';
import type { ApiAttachment, PriorityUid } from './testCase';
import type { ApiUserBrief } from './testRun';
import type { BugSeverityUid, BugStatusUid } from './bug';

export type SessionStatusUid = 'planned' | 'in_progress' | 'completed';
export type SessionEntryTypeUid = 'note' | 'observation' | 'question' | 'bug';

export const SESSION_ENTRY_TYPES: SessionEntryTypeUid[] = ['note', 'observation', 'question', 'bug'];

export type ApiSessionTester = ApiUserBrief & { joined_at: string | null };

/** `App\Http\Resources\ExploratorySessionResource` */
export type ApiSession = {
  id: number;
  project_id: number;
  title: string;
  /** Teks biasa */
  charter: string;
  areas: string | null;
  timebox_minutes: number;
  status: SessionStatusUid;
  /** Timer sedang berjalan (bukan dijeda) */
  is_running: boolean;
  /** Detik yang sudah berjalan saat respons dibuat */
  elapsed_seconds: number;
  started_at: string | null;
  completed_at: string | null;
  created_by?: ApiUser;
  testers?: ApiSessionTester[];
  tags?: ApiTag[];
  entries_count?: number;
  bugs_count?: number;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiSessionInput = {
  title?: string;
  charter?: string;
  areas?: string | null;
  timebox_minutes?: number;
  tester_ids?: number[];
  tag_ids?: number[];
};

export type ApiSessionQuery = {
  q?: string;
  status?: SessionStatusUid[];
  tester_id?: number;
  page?: number;
  per_page?: number;
};

export type ApiSessionEntryBug = {
  id: number;
  number: number;
  title: string;
  status: BugStatusUid;
  severity: BugSeverityUid;
};

export type ApiSessionEntryTestCase = { id: number; title: string; folder_id: number; is_deleted: boolean };

/** `App\Http\Resources\SessionEntryResource` */
export type ApiSessionEntry = {
  id: number;
  session_id: number;
  is_deleted: false;
  type: SessionEntryTypeUid;
  /** Teks biasa */
  body: string;
  /** Detik sejak sesi dimulai (posisi timer) */
  offset_seconds: number;
  author?: ApiUserBrief;
  converted_test_case: ApiSessionEntryTestCase | null;
  bugs: ApiSessionEntryBug[];
  attachments: ApiAttachment[];
  created_at: string | null;
  updated_at: string | null;
};

/** Catatan yang dihapus, hanya muncul saat polling dengan `since`. */
export type ApiDeletedSessionEntry = { id: number; session_id: number; is_deleted: true; updated_at: string | null };

export type ApiSessionEntryChange = ApiSessionEntry | ApiDeletedSessionEntry;

export type ApiSessionEntryList = { data: ApiSessionEntryChange[]; meta: { server_time: string } };

export type ApiSessionEntryInput = { type?: SessionEntryTypeUid; body?: string };

export type ApiConvertToCaseInput = { folder_id: number; title?: string | null; priority?: PriorityUid | null };
