'use client';
import { useEffect, useState } from 'react';
import { Spinner } from '@heroui/react';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import { fetchBugs } from '@/lib/api/bugs';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { logError } from '@/utils/errorHandler';
import type { ApiBug } from '@/types/api';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { BugLinkMessages } from '@/types/bugLink';

type Props = {
  projectId: number;
  testCaseId: number;
  locale: string;
  messages: BugLinkMessages;
  severityMessages: BugSeverityMessages;
  bugStatusMessages: BugStatusMessages;
};

/** Bug yang terkait test case: langsung, atau lewat run case yang gagal karenanya. */
export default function RelatedBugs({
  projectId,
  testCaseId,
  locale,
  messages,
  severityMessages,
  bugStatusMessages,
}: Props) {
  const [bugs, setBugs] = useState<ApiBug[] | null>(null);

  useEffect(() => {
    let active = true;
    fetchBugs(projectId, { test_case_id: testCaseId, per_page: 50, sort: '-number' })
      .then((res) => active && setBugs(res.data))
      .catch((error: unknown) => {
        logError('Error fetching related bugs', error);
        if (active) setBugs([]);
      });
    return () => {
      active = false;
    };
  }, [projectId, testCaseId]);

  if (bugs === null) {
    return <Spinner size="sm" />;
  }
  if (bugs.length === 0) {
    return <p className="text-sm text-default-500">{messages.noRelatedBugs}</p>;
  }
  return (
    <ul className="space-y-2">
      {bugs.map((bug) => (
        <li key={bug.id} className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-default-400">#{bug.number}</span>
          <Link
            href={`/projects/${projectId}/bugs/${bug.id}`}
            locale={locale}
            className={`${NextUiLinkClasses} truncate max-w-md`}
          >
            {bug.title}
          </Link>
          <BugStatusChip status={bug.status} messages={bugStatusMessages} />
          <BugSeverityChip severity={bug.severity} messages={severityMessages} />
        </li>
      ))}
    </ul>
  );
}
