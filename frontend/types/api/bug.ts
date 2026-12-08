import type { ApiUserBrief, RunCaseStatusUid } from './testRun';
import type { ApiAttachment, PriorityUid } from './testCase';

export type BugSeverityUid = 'critical' | 'major' | 'minor' | 'trivial';
export type BugStatusUid = 'open' | 'in_progress' | 'resolved' | 'closed' | 'reopened';

/** `App\Http\Resources\BugResource` */
export type ApiBug = {
  id: number;
  project_id: number;
  /** Nomor urut per project (#1, #2, …) */
  number: number;
  title: string;
  /** HTML */
  description: string | null;
  /** HTML */
  steps_to_reproduce: string | null;
  /** HTML */
  expected_result: string | null;
  /** HTML */
  actual_result: string | null;
  severity: BugSeverityUid;
  priority: PriorityUid;
  status: BugStatusUid;
  environment: string | null;
  is_public: boolean;
  /** Teks biasa untuk halaman publik */
  public_summary: string | null;
  reporter?: ApiUserBrief | null;
  assignee?: ApiUserBrief | null;
  folder_id: number | null;
  folder?: { id: number; name: string } | null;
  test_case_id: number | null;
  test_case?: { id: number; title: string; folder_id: number; is_deleted: boolean } | null;
  test_run_case_id: number | null;
  run_case?: {
    id: number;
    status: RunCaseStatusUid;
    run: { id: number; name: string; is_deleted: boolean };
  } | null;
  /** Semua run case yang gagal karena bug ini; `is_origin` = tempat bug dibuat. */
  linked_run_cases?: ApiBugLinkedRunCase[];
  exploratory_session_entry_id: number | null;
  /** Catatan sesi exploratory asal bug (detail bug) */
  session_entry?: {
    id: number;
    type: 'note' | 'observation' | 'question' | 'bug';
    offset_seconds: number;
    is_deleted: boolean;
    session: { id: number; title: string; is_deleted: boolean };
  } | null;
  attachments?: ApiAttachment[];
  attachments_count?: number;
  comments_count?: number;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiBugInput = {
  title?: string;
  description?: string | null;
  steps_to_reproduce?: string | null;
  expected_result?: string | null;
  actual_result?: string | null;
  severity?: BugSeverityUid;
  priority?: PriorityUid;
  status?: BugStatusUid;
  environment?: string | null;
  assignee_id?: number | null;
  folder_id?: number | null;
  test_case_id?: number | null;
  is_public?: boolean;
  public_summary?: string | null;
};

export type BugSortKey = 'number' | 'created_at' | 'updated_at' | 'severity' | 'priority' | 'status';

export type ApiBugQuery = {
  q?: string;
  severity?: BugSeverityUid[];
  /** `active` = open + in_progress + reopened */
  status?: (BugStatusUid | 'active')[];
  priority?: PriorityUid[];
  /** `0` = belum di-assign */
  assignee_id?: number;
  reporter_id?: number;
  folder_id?: number;
  test_case_id?: number;
  is_public?: boolean;
  sort?: BugSortKey | `-${BugSortKey}`;
  page?: number;
  per_page?: number;
};

/** `GET /run-cases/{id}/bugs/draft` — isian awal form bug dari hasil Failed. */
export type ApiBugDraft = Required<
  Pick<
    ApiBugInput,
    | 'title'
    | 'description'
    | 'steps_to_reproduce'
    | 'expected_result'
    | 'actual_result'
    | 'severity'
    | 'priority'
    | 'environment'
    | 'folder_id'
    | 'test_case_id'
  >
> & {
  attachments_count: number;
  /** Hanya pada draft dari catatan sesi exploratory */
  session_id?: number;
};

export type ApiBugSummary = {
  total: number;
  active: number;
  by_status: Record<BugStatusUid, number>;
  active_by_severity: Record<BugSeverityUid, number>;
};

export type ApiBugLinkedRunCase = {
  id: number;
  status: RunCaseStatusUid;
  is_origin: boolean;
  run: { id: number; name: string; is_deleted: boolean };
};

/** Ringkasan bug yang dibuat otomatis saat hasil Failed dicatat. */
export type ApiAutoBug = {
  id: number;
  number: number;
  title: string;
  test_run_case_id: number | null;
};
