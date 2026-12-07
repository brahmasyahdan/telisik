'use client';
import { useEffect, useState } from 'react';
import { Chip, Spinner, Tooltip, addToast } from '@heroui/react';
import { Bug, Link2, Unlink } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import LinkBugDialog from '@/components/LinkBugDialog';
import { fetchRunCaseBugs, linkBugToRunCase, unlinkBugFromRunCase } from '@/lib/api/bugs';
import { isApiError } from '@/lib/api/client';
import { Link, NextUiLinkClasses, useRouter } from '@/src/i18n/routing';
import { logError } from '@/utils/errorHandler';
import type { ApiBug } from '@/types/api';
import type { RunDetailMessages } from '@/types/run';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { BugLinkMessages } from '@/types/bugLink';

type Props = {
  projectId: string;
  runCaseId: number;
  locale: string;
  canReport: boolean;
  messages: RunDetailMessages;
  linkMessages: BugLinkMessages;
  severityMessages: BugSeverityMessages;
  bugStatusMessages: BugStatusMessages;
  onCountChange: (count: number) => void;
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

/** Bug yang tertaut ke run case ini: dibuat dari sini (asal) atau ditautkan kemudian. */
export default function RunCaseBugs({
  projectId,
  runCaseId,
  locale,
  canReport,
  messages,
  linkMessages,
  severityMessages,
  bugStatusMessages,
  onCountChange,
}: Props) {
  const [bugs, setBugs] = useState<ApiBug[] | null>(null);
  const [isLinkOpen, setIsLinkOpen] = useState(false);

  const apply = (next: ApiBug[]) => {
    setBugs(next);
    onCountChange(next.length);
  };

  useEffect(() => {
    fetchRunCaseBugs(runCaseId)
      .then(setBugs)
      .catch((error: unknown) => {
        logError('Error fetching run case bugs', error);
        setBugs([]);
      });
  }, [runCaseId]);

  const notifyError = (error: unknown) => {
    logError('Run case bug link error', error);
    addToast({
      title: 'Error',
      color: 'danger',
      description: isApiError(error) ? error.message : linkMessages.actionFailed,
    });
  };

  const onLink = async (bug: ApiBug) => {
    try {
      apply(await linkBugToRunCase(runCaseId, bug.id));
      setIsLinkOpen(false);
      addToast({ title: 'Success', color: 'success', description: `${linkMessages.bugLinked}: #${bug.number}` });
    } catch (error: unknown) {
      notifyError(error);
    }
  };

  const onUnlink = async (bug: ApiBug) => {
    try {
      await unlinkBugFromRunCase(runCaseId, bug.id);
      apply((bugs ?? []).filter((entry) => entry.id !== bug.id));
      addToast({ title: 'Success', color: 'success', description: `${linkMessages.bugUnlinked}: #${bug.number}` });
    } catch (error: unknown) {
      notifyError(error);
    }
  };

  return (
    <div className="p-1 sm:p-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <CreateBugButton
          projectId={projectId}
          runCaseId={runCaseId}
          locale={locale}
          isDisabled={!canReport}
          label={messages.createBug}
        />
        <AsyncButton
          size="sm"
          variant="bordered"
          startContent={<Link2 size={16} />}
          isDisabled={!canReport}
          onPress={() => setIsLinkOpen(true)}
        >
          {linkMessages.linkBug}
        </AsyncButton>
      </div>
      {bugs === null && <Spinner size="sm" />}
      {bugs?.length === 0 && <p className="text-sm text-default-500">{messages.noLinkedBugs}</p>}
      <ul className="space-y-2">
        {bugs?.map((bug) => {
          const isOrigin = bug.test_run_case_id === runCaseId;
          return (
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
              {isOrigin ? (
                <Tooltip content={linkMessages.originHint}>
                  <Chip size="sm" variant="bordered">
                    {linkMessages.origin}
                  </Chip>
                </Tooltip>
              ) : (
                canReport && (
                  <AsyncButton
                    size="sm"
                    variant="light"
                    color="danger"
                    startContent={<Unlink size={14} />}
                    onPress={() => onUnlink(bug)}
                  >
                    {linkMessages.unlinkBug}
                  </AsyncButton>
                )
              )}
            </li>
          );
        })}
      </ul>
      <LinkBugDialog
        isOpen={isLinkOpen}
        projectId={Number(projectId)}
        excludeIds={(bugs ?? []).map((bug) => bug.id)}
        messages={linkMessages}
        onClose={() => setIsLinkOpen(false)}
        onSelect={onLink}
      />
    </div>
  );
}
