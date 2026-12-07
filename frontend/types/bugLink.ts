import type { MessagesOf } from '@/utils/messages';

/** Pesan namespace `BugLinks`: tautan bug <-> run case / test case, bug massal & otomatis. */
export const BUG_LINK_MESSAGE_KEYS = [
  'link_bug',
  'link_bug_title',
  'search_bug',
  'no_bugs_found',
  'bug_linked',
  'unlink_bug',
  'bug_unlinked',
  'origin',
  'origin_hint',
  'failed_prompt_title',
  'failed_prompt_body',
  'create_new_bug',
  'later',
  'auto_bug_created',
  'create_bugs_for_failures',
  'bulk_title',
  'bulk_body',
  'bulk_none',
  'bulk_create',
  'bugs_created',
  'cancel',
  'related_bugs',
  'no_related_bugs',
  'linked_runs',
  'test_case',
  'search_test_case',
  'no_cases_found',
  'clear',
  'action_failed',
] as const;

export type BugLinkMessages = MessagesOf<typeof BUG_LINK_MESSAGE_KEYS>;
