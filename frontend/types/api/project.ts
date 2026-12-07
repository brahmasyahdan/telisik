import type { ApiUser } from './user';
import type { MemberRoleUid } from '@/types/base';

/** `App\Http\Resources\ProjectResource` */
export type ApiProject = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  /** Terlihat oleh semua user yang login */
  is_public: boolean;
  /** Halaman daftar bug publik aktif */
  public_bugs_enabled: boolean;
  public_bugs_noindex: boolean;
  settings: ApiProjectSettings;
  owner_id: number;
  owner?: ApiUser;
  members_count?: number;
  my_role: MemberRoleUid | null;
  is_owner: boolean;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiProjectInput = {
  name?: string;
  description?: string | null;
  is_public?: boolean;
  public_bugs_enabled?: boolean;
  public_bugs_noindex?: boolean;
  settings?: Partial<ApiProjectSettings>;
};

export type ApiProjectSettings = {
  /** Bug dibuat otomatis saat run case ditandai Failed dan belum punya bug. */
  auto_create_bugs_on_fail: boolean;
};

/** `App\Http\Resources\ProjectMemberResource` */
export type ApiProjectMember = {
  id: number;
  project_id: number;
  user_id: number;
  role: MemberRoleUid;
  is_owner: boolean | null;
  user?: {
    id: number;
    name: string;
    /** Hanya untuk Manager project */
    email?: string;
    avatar_url: string | null;
  };
  created_at: string | null;
};

/** `App\Http\Resources\TagResource` */
export type ApiTag = {
  id: number;
  project_id: number;
  name: string;
};
