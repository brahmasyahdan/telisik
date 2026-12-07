'use client';
import { useEffect, useState } from 'react';
import { Spinner } from '@heroui/react';
import { Bug } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import { fetchRunCaseBugs } from '@/lib/api/bugs';
import { Link, NextUiLinkClasses, useRouter } from '@/src/i18n/routing';
import { logError } from '@/utils/errorHandler';
import type { ApiBug } from '@/types/api';
import type { RunDetailMessages } from '@/types/run';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';

type Props = {
  projectId: string;
  runCaseId: number;
  locale: string;
  canReport: boolean;
  messages: RunDetailMessages;
  severityMessages: BugSeverityMessages;
  bugStatusMessages: BugStatusMessages;
};

/** Tombol "Buat bug" dari run case: membuka form bug yang diisi otomatis dari hasil Failed. */
export function CreateBugButton({
  projectId,
  runCaseId,
  locale,
  isDisabled,
  label,
}: {
  projectId: string;
  runCaseId: number;
  locale: string;
  isDisabled: boolean;
  label: string;
}) {
  const router = useRouter();
  return (
    <AsyncButton
      size="sm"
      color="danger"
      variant="flat"
      startContent={<Bug size={16} />}
      isDisabled={isDisabled}
      onPress={() => router.push(`/projects/${projectId}/bugs/new?runCaseId=${runCaseId}`, { locale })}
    >
      {label}
    </AsyncButton>
  );
}

/** Bug yang dibuat dari run case ini. */
export default function RunCaseBugs({
  projectId,
  runCaseId,
  locale,
  canReport,
  messages,
  severityMessages,
  bugStatusMessages,
}: Props) {
  const [bugs, setBugs] = useState<ApiBug[] | null>(null);

  useEffect(() => {
    fetchRunCaseBugs(runCaseId)
      .then(setBugs)
      .catch((error: unknown) => {
        logError('Error fetching run case bugs', error);
        setBugs([]);
      });
  }, [runCaseId]);

  return (
    <div className="p-1 sm:p-4 space-y-3">
      <CreateBugButton
        projectId={projectId}
        runCaseId={runCaseId}
        locale={locale}
        isDisabled={!canReport}
        label={messages.createBug}
      />
      {bugs === null && <Spinner size="sm" />}
      {bugs?.length === 0 && <p className="text-sm text-default-500">{messages.noLinkedBugs}</p>}
      <ul className="space-y-2">
        {bugs?.map((bug) => (
          <li key={bug.id} className="flex flex-wrap items-center gap-2">
            <span className="text-default-400 text-sm">#{bug.number}</span>
            <Link
              href={`/projects/${projectId}/bugs/${bug.id}`}
              locale={locale}
              className={`${NextUiLinkClasses} truncate max-w-xs`}
            >
              {bug.title}
            </Link>
            <BugStatusChip status={bug.status} messages={bugStatusMessages} />
            <BugSeverityChip severity={bug.severity} messages={severityMessages} />
          </li>
        ))}
      </ul>
    </div>
  );
}
