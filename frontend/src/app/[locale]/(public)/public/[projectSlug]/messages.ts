import { getTranslations } from 'next-intl/server';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';

/** Pesan label severity/status untuk halaman publik (server component). */
export async function getBugLabelMessages(locale: string) {
  const sv = await getTranslations({ locale, namespace: 'BugSeverity' });
  const st = await getTranslations({ locale, namespace: 'BugStatus' });
  const severityMessages: BugSeverityMessages = {
    critical: sv('critical'),
    major: sv('major'),
    minor: sv('minor'),
    trivial: sv('trivial'),
  };
  const statusMessages: BugStatusMessages = {
    open: st('open'),
    in_progress: st('in_progress'),
    resolved: st('resolved'),
    closed: st('closed'),
    reopened: st('reopened'),
  };
  return { severityMessages, statusMessages };
}

export function formatPublicDate(value: string | null, locale: string) {
  return value ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value)) : '-';
}
