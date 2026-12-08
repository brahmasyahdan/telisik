import type { BugSeverityUid, BugStatusUid } from './api/bug';
import type { MessagesOf } from '@/utils/messages';

/** Kunci namespace `Bugs` di messages/*.json. */
export const BUGS_MESSAGE_KEYS = [
  'bug_list',
  'bug',
  'new_bug',
  'search',
  'title',
  'severity',
  'priority',
  'status',
  'assignee',
  'reporter',
  'module',
  'environment',
  'environment_placeholder',
  'description',
  'steps_to_reproduce',
  'expected_result',
  'actual_result',
  'show_on_public_page',
  'public_summary',
  'public_summary_hint',
  'public_manager_only',
  'public',
  'source',
  'test_case',
  'test_run',
  'deleted',
  'created_at',
  'last_update',
  'resolved_at',
  'unassigned',
  'no_module',
  'active',
  'all_statuses',
  'all_severities',
  'all_assignees',
  'sort',
  'sort_newest',
  'sort_updated',
  'sort_severity',
  'sort_priority',
  'no_bugs_found',
  'actions',
  'delete',
  'delete_bug',
  'are_you_sure',
  'close',
  'save',
  'create',
  'cancel',
  'saved',
  'created',
  'failed_to_save',
  'please_enter_title',
  'are_you_sure_leave',
  'from_run_case',
  'from_session_entry',
  'exploratory_session',
  'copy_attachments',
  'copy_entry_attachments',
  'details',
  'attachments',
  'comments',
  'not_found',
  'back_to_list',
  'add_bug',
  'remove_draft',
  'next_draft_hint',
  'attachments_hint',
  'remove_file',
  'file_too_large',
  'file_type_not_allowed',
  'bugs_created',
  'uploading_attachments',
  'attachments_failed',
  'bug_not_created',
] as const;

export type BugsMessages = MessagesOf<typeof BUGS_MESSAGE_KEYS>;
export type BugSeverityMessages = Record<BugSeverityUid, string>;
export type BugStatusMessages = Record<BugStatusUid, string>;

export type BugSeverityType = {
  uid: BugSeverityUid;
  color: 'danger' | 'warning' | 'primary' | 'default';
  chartColor: string;
};

export type BugStatusType = {
  uid: BugStatusUid;
  color: 'primary' | 'warning' | 'success' | 'default' | 'danger';
};
