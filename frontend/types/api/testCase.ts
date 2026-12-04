import type { ApiUser } from './user';
import type { ApiTag } from './project';

export type PriorityUid = 'critical' | 'high' | 'medium' | 'low';
export type TestTypeUid =
  | 'other'
  | 'security'
  | 'performance'
  | 'accessibility'
  | 'functional'
  | 'acceptance'
  | 'usability'
  | 'smoke_sanity'
  | 'compatibility'
  | 'destructive'
  | 'regression'
  | 'automated'
  | 'manual';
export type AutomationStatusUid = 'automated' | 'automation_not_required' | 'cannot_be_automated' | 'obsolete';
export type ContentModeUid = 'text' | 'steps';
export type CustomFieldTypeUid = 'text' | 'number' | 'select' | 'multi_select' | 'date' | 'checkbox';
export type CustomFieldValue = string | number | boolean | string[] | null;

/** `App\Http\Resources\FolderResource` */
export type ApiFolder = {
  id: number;
  project_id: number;
  parent_id: number | null;
  name: string;
  description: string | null;
  position: number;
  cases_count?: number;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiFolderInput = {
  name?: string;
  description?: string | null;
  parent_id?: number | null;
  position?: number;
};

/** `App\Http\Resources\TestCaseStepResource` */
export type ApiTestCaseStep = {
  id: number;
  position: number;
  /** HTML */
  action: string;
  /** HTML */
  expected: string | null;
};

/** `App\Http\Resources\AttachmentResource` */
export type ApiAttachment = {
  id: number;
  title: string | null;
  original_name: string;
  mime_type: string | null;
  size_bytes: number;
  is_image: boolean;
  /** Signed URL unduhan (kedaluwarsa ±30 menit) */
  url: string;
  /** Signed URL tampil inline (gambar/PDF) */
  preview_url: string | null;
  uploaded_by?: ApiUser;
  created_at: string | null;
};

/** `App\Http\Resources\TestCaseResource` */
export type ApiTestCase = {
  id: number;
  project_id: number;
  folder_id: number;
  case_template_id: number | null;
  external_id: string | null;
  title: string;
  /** HTML */
  description: string | null;
  /** HTML */
  preconditions: string | null;
  /** HTML */
  expected_result: string | null;
  content_mode: ContentModeUid;
  type: TestTypeUid;
  priority: PriorityUid;
  automation_status: AutomationStatusUid;
  custom_values: Record<string, CustomFieldValue>;
  is_parameterized: boolean;
  steps?: ApiTestCaseStep[];
  steps_count?: number;
  tags?: ApiTag[];
  attachments?: ApiAttachment[];
  folder?: ApiFolder;
  created_by?: ApiUser;
  updated_by?: ApiUser;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiStepInput = { action: string; expected?: string | null };

export type ApiTestCaseInput = {
  title?: string;
  external_id?: string | null;
  description?: string | null;
  preconditions?: string | null;
  expected_result?: string | null;
  content_mode?: ContentModeUid;
  type?: TestTypeUid;
  priority?: PriorityUid;
  automation_status?: AutomationStatusUid;
  case_template_id?: number | null;
  custom_values?: Record<string, CustomFieldValue>;
  folder_id?: number;
  steps?: ApiStepInput[];
  tag_ids?: number[];
};

export type ApiTestCaseQuery = {
  q?: string;
  priority?: PriorityUid[];
  type?: TestTypeUid[];
  automation_status?: AutomationStatusUid[];
  tag_ids?: number[];
  include_subfolders?: boolean;
  folder_id?: number;
  sort?: string;
  page?: number;
  per_page?: number;
};

/** `App\Http\Resources\CommentResource` */
export type ApiComment = {
  id: number;
  /** HTML */
  body: string;
  user?: ApiUser;
  can_edit: boolean;
  created_at: string | null;
  updated_at: string | null;
};

/** `App\Http\Resources\CustomFieldResource` */
export type ApiCustomField = {
  id: number;
  project_id: number;
  key: string;
  label: string;
  type: CustomFieldTypeUid;
  options: string[];
  is_required: boolean;
  position: number;
};

export type ApiCustomFieldInput = {
  key?: string;
  label?: string;
  type?: CustomFieldTypeUid;
  options?: string[];
  is_required?: boolean;
  position?: number;
};

/** `App\Http\Resources\CaseTemplateResource` */
export type ApiCaseTemplate = {
  id: number;
  project_id: number;
  name: string;
  is_default: boolean;
  fields?: ApiCustomField[];
  cases_count?: number;
};

export type ApiCaseTemplateInput = {
  name?: string;
  is_default?: boolean;
  field_ids?: number[];
};

export type BulkCaseAction = 'delete' | 'duplicate' | 'move';
