import type { BugSeverityUid, BugStatusUid } from './bug';

/** `GET /public/projects/{slug}` */
export type ApiPublicProject = {
  slug: string;
  name: string;
  description: string | null;
  noindex: boolean;
  stats: {
    total: number;
    active: number;
    by_status: Partial<Record<BugStatusUid, number>>;
    active_by_severity: Partial<Record<BugSeverityUid, number>>;
  };
};

/** `App\Http\Resources\PublicBugResource`: hanya field aman. */
export type ApiPublicBug = {
  number: number;
  title: string;
  public_summary: string | null;
  severity: BugSeverityUid;
  status: BugStatusUid;
  environment: string | null;
  created_at: string | null;
  updated_at: string | null;
  resolved_at: string | null;
};

export type PublicBugSort = '-created_at' | '-updated_at' | 'severity' | '-number';

export type PublicBugQuery = {
  q?: string;
  /** `active` atau status bug; kosong = semua */
  status?: BugStatusUid | 'active';
  severity?: BugSeverityUid;
  sort?: PublicBugSort;
  page?: number;
};
