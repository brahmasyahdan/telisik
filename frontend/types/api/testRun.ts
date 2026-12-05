import type { ApiUser } from './user';
import type { ApiBugSummary } from './bug';
import type { ApiTag } from './project';
import type { ApiAttachment, ApiTestCase, AutomationStatusUid, PriorityUid, TestTypeUid } from './testCase';

/** Ringkasan user yang cukup untuk ditampilkan (avatar + nama). */
export type ApiUserBrief = Pick<ApiUser, 'id' | 'name' | 'avatar_url'> & Partial<ApiUser>;

export type RunStatusUid = 'new' | 'in_progress' | 'under_review' | 'rejected' | 'done' | 'closed';
export type RunCaseStatusUid = 'untested' | 'passed' | 'failed' | 'blocked' | 'retest' | 'skipped';

export type ApiRunProgress = {
  total: number;
  executed: number;
  /** Persentase passed dari yang sudah dieksekusi; null bila belum ada eksekusi */
  pass_rate: number | null;
  counts: Record<RunCaseStatusUid, number>;
};

/** `App\Http\Resources\TestRunResource` */
export type ApiTestRun = {
  id: number;
  project_id: number;
  name: string;
  /** HTML */
  description: string | null;
  status: RunStatusUid;
  source: 'manual' | 'junit';
  due_date: string | null;
  started_at: string | null;
  completed_at: string | null;
  progress: ApiRunProgress;
  tags?: ApiTag[];
  created_by?: ApiUser;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiTestRunInput = {
  name?: string;
  description?: string | null;
  status?: RunStatusUid;
  due_date?: string | null;
  tag_ids?: number[];
  case_ids?: number[];
};

/** `App\Http\Resources\TestRunResultResource` */
export type ApiTestRunResult = {
  id: number;
  test_run_case_id: number;
  status: RunCaseStatusUid;
  executed_by?: ApiUserBrief;
  executed_at: string | null;
  duration_seconds: number | null;
  /** HTML */
  note: string | null;
  /** Hanya pada riwayat lintas run (`GET /cases/{id}/history`) */
  run?: { id: number; name: string; is_deleted: boolean };
};

/** `App\Http\Resources\TestRunCaseResource` */
export type ApiTestRunCase = {
  id: number;
  test_run_id: number;
  test_case_id: number;
  dataset_row_id: number | null;
  parameters: Record<string, string>;
  status: RunCaseStatusUid;
  assignee?: ApiUserBrief | null;
  last_executed_by?: ApiUserBrief | null;
  last_executed_at: string | null;
  test_case?: ApiTestCase & { deleted_at?: string | null };
  results?: ApiTestRunResult[];
  attachments?: ApiAttachment[];
  comments_count?: number;
  bugs_count?: number;
  updated_at: string | null;
};

export type ApiRunCaseQuery = {
  status?: RunCaseStatusUid[];
  assignee_id?: number;
  folder_id?: number;
  priority?: PriorityUid[];
  tag_ids?: number[];
  q?: string;
  per_page?: number;
  page?: number;
};

/** `GET /projects/{id}/dashboard` */
export type ApiDashboard = {
  cases: {
    total: number;
    by_type: Record<TestTypeUid, number>;
    by_priority: Record<PriorityUid, number>;
    by_automation_status: Record<AutomationStatusUid, number>;
  };
  runs: {
    total: number;
    active: number;
    recent: { id: number; name: string; status: RunStatusUid; updated_at: string | null; progress: ApiRunProgress }[];
  };
  bugs: ApiBugSummary;
  activity: ({ date: string } & Record<Exclude<RunCaseStatusUid, 'untested'>, number>)[];
  folders_count: number;
  tags_count: number;
};
