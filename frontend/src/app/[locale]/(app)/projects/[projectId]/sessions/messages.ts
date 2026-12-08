import { useTranslations } from 'next-intl';
import { SESSIONS_MESSAGE_KEYS, type SessionEntryTypeMessages, type SessionStatusMessages } from '@/types/session';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { PriorityMessages } from '@/types/priority';
import { pickMessages } from '@/utils/messages';

/** Semua pesan halaman sesi exploratory (daftar & ruang kerja). Dipanggil dari server component. */
export function useSessionPageMessages() {
  const messages = pickMessages(useTranslations('Sessions'), SESSIONS_MESSAGE_KEYS);
  const st = useTranslations('SessionStatus');
  const statusMessages: SessionStatusMessages = {
    planned: st('planned'),
    in_progress: st('in_progress'),
    completed: st('completed'),
  };
  const et = useTranslations('SessionEntryType');
  const entryTypeMessages: SessionEntryTypeMessages = {
    note: et('note'),
    observation: et('observation'),
    question: et('question'),
    bug: et('bug'),
  };
  const bst = useTranslations('BugStatus');
  const bugStatusMessages: BugStatusMessages = {
    open: bst('open'),
    in_progress: bst('in_progress'),
    resolved: bst('resolved'),
    closed: bst('closed'),
    reopened: bst('reopened'),
  };
  const bugSeverityMessages: BugSeverityMessages = pickMessages(useTranslations('BugSeverity'), [
    'critical',
    'major',
    'minor',
    'trivial',
  ] as const);
  const priorityMessages: PriorityMessages = pickMessages(useTranslations('Priority'), [
    'critical',
    'high',
    'medium',
    'low',
  ] as const);
  const attachmentMessages = pickMessages(useTranslations('Attachments'), [
    'click_to_upload',
    'or_drag_and_drop',
    'max_file_size',
    'download',
  ] as const);

  return {
    messages,
    statusMessages,
    entryTypeMessages,
    bugStatusMessages,
    bugSeverityMessages,
    priorityMessages,
    attachmentMessages,
  };
}

export type SessionPageMessages = ReturnType<typeof useSessionPageMessages>;
