import { useTranslations } from 'next-intl';
import { BUGS_MESSAGE_KEYS, type BugSeverityMessages, type BugStatusMessages } from '@/types/bug';
import type { PriorityMessages } from '@/types/priority';
import type { CommentMessages } from '@/types/comment';
import type { AttachmentMessages } from '@/types/attachment';
import { pickMessages } from '@/utils/messages';
import { JIRA_MESSAGE_KEYS } from '@/types/integration';
import { BUG_LINK_MESSAGE_KEYS } from '@/types/bugLink';

/** Semua pesan yang dipakai halaman bug (daftar, form, detail). Dipanggil dari server component. */
export function useBugPageMessages() {
  const messages = pickMessages(useTranslations('Bugs'), BUGS_MESSAGE_KEYS);
  const severityMessages: BugSeverityMessages = pickMessages(useTranslations('BugSeverity'), [
    'critical',
    'major',
    'minor',
    'trivial',
  ] as const);
  const st = useTranslations('BugStatus');
  const statusMessages: BugStatusMessages = {
    open: st('open'),
    in_progress: st('in_progress'),
    resolved: st('resolved'),
    closed: st('closed'),
    reopened: st('reopened'),
  };
  const priorityMessages: PriorityMessages = pickMessages(useTranslations('Priority'), [
    'critical',
    'high',
    'medium',
    'low',
  ] as const);
  const commentMessages: CommentMessages = pickMessages(useTranslations('Comments'), [
    'comments',
    'no_comments',
    'add_comment',
    'save',
    'cancel',
    'placeholder',
    'not_included_in_run',
    'comment_added',
    'failed_to_add_comment',
    'comment_updated',
    'failed_to_update_comment',
    'comment_deleted',
    'failed_to_delete_comment',
  ] as const);
  const attachmentMessages: AttachmentMessages = pickMessages(useTranslations('Attachments'), [
    'attachments',
    'no_attachments',
    'click_to_upload',
    'or_drag_and_drop',
    'max_file_size',
    'download',
    'close',
    'delete',
    'not_included_in_run',
    'attachment_uploaded',
    'failed_to_upload_attachment',
    'attachment_deleted',
    'failed_to_delete_attachment',
  ] as const);

  const jiraMessages = pickMessages(useTranslations('Jira'), JIRA_MESSAGE_KEYS);
  const linkMessages = pickMessages(useTranslations('BugLinks'), BUG_LINK_MESSAGE_KEYS);

  return {
    messages,
    severityMessages,
    statusMessages,
    priorityMessages,
    commentMessages,
    attachmentMessages,
    jiraMessages,
    linkMessages,
  };
}

export type BugPageMessages = ReturnType<typeof useBugPageMessages>;
