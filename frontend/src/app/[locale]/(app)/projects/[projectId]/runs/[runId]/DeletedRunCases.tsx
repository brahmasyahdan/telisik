'use client';
import { Button, Chip } from '@heroui/react';
import { CopyMinus, CopyPlus, Trash2 } from 'lucide-react';
import RunCaseStatus from './RunCaseStatus';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import type { ApiTestRunCase } from '@/types/api';
import type { RunMessages } from '@/types/run';
import type { TestRunCaseStatusMessages } from '@/types/status';

type Props = {
  projectId: string;
  runId: string;
  locale: string;
  /** Run case tersimpan yang test case-nya sudah dihapus. */
  runCases: ApiTestRunCase[];
  includedIds: Set<number>;
  canReport: boolean;
  onIncludeCase: (caseId: number, include: boolean) => void;
  messages: Pick<
    RunMessages,
    'deletedCasesTitle' | 'deletedCasesHint' | 'removedOnSave' | 'includeInRun' | 'excludeFromRun'
  >;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
};

/**
 * Test case yang sudah dihapus tidak ada di folder mana pun, jadi run case-nya ditampilkan di sini:
 * tetap terlihat (ikut dihitung di progres) dan bisa dikeluarkan dari run.
 */
export default function DeletedRunCases({
  projectId,
  runId,
  locale,
  runCases,
  includedIds,
  canReport,
  onIncludeCase,
  messages,
  testRunCaseStatusMessages,
}: Props) {
  if (runCases.length === 0) return null;

  return (
    <section
      aria-label={messages.deletedCasesTitle}
      className="m-3 rounded-medium border-1 border-warning-200 bg-warning-50 p-3 dark:border-warning-100/40 dark:bg-warning-50/10"
    >
      <div className="flex items-center gap-2">
        <Trash2 size={16} className="shrink-0 text-warning-600" />
        <h4 className="text-sm font-bold">{messages.deletedCasesTitle}</h4>
        <Chip size="sm" variant="flat" color="warning">
          {runCases.length}
        </Chip>
      </div>
      <p className="mt-1 text-xs text-default-600">{messages.deletedCasesHint}</p>
      <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto">
        {runCases.map((runCase) => {
          const caseId = runCase.test_case_id;
          const isIncluded = includedIds.has(caseId);
          const title = runCase.test_case?.title ?? `#${caseId}`;
          const externalId = runCase.test_case?.external_id;
          return (
            <li
              key={runCase.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-small bg-content1 px-2 py-1.5"
            >
              <span
                className="flex items-center"
                title={testRunCaseStatusMessages[runCase.status]}
                aria-label={testRunCaseStatusMessages[runCase.status]}
              >
                <RunCaseStatus uid={runCase.status} />
              </span>
              <div className={`min-w-[10rem] flex-1 text-sm ${isIncluded ? '' : 'text-default-400 line-through'}`}>
                {externalId && <span className="me-1 whitespace-nowrap text-default-400">{externalId}</span>}
                {isIncluded ? (
                  <Link
                    href={`/projects/${projectId}/runs/${runId}/cases/${runCase.id}`}
                    locale={locale}
                    className={`${NextUiLinkClasses} break-words`}
                  >
                    {title}
                  </Link>
                ) : (
                  <span className="break-words">{title}</span>
                )}
              </div>
              <div className="ms-auto flex items-center gap-2">
                {!isIncluded && (
                  <Chip size="sm" variant="flat" color="danger">
                    {messages.removedOnSave}
                  </Chip>
                )}
                <Button
                  size="sm"
                  variant="light"
                  isDisabled={!canReport}
                  startContent={isIncluded ? <CopyMinus size={16} /> : <CopyPlus size={16} />}
                  onPress={() => onIncludeCase(caseId, !isIncluded)}
                >
                  {isIncluded ? messages.excludeFromRun : messages.includeInRun}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
