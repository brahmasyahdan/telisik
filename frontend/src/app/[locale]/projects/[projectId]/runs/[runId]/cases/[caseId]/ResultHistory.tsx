'use client';
import { useEffect, useState } from 'react';
import { Spinner } from '@heroui/react';
import dayjs from 'dayjs';
import RunCaseStatus from '../../RunCaseStatus';
import RichTextView from '@/components/RichTextView';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { fetchCaseHistory } from '@/lib/api/runs';
import { logError } from '@/utils/errorHandler';
import type { ApiTestRunCase, ApiTestRunResult } from '@/types/api';
import type { RunDetailMessages } from '@/types/run';
import type { TestRunCaseStatusMessages } from '@/types/status';

type Props = {
  projectId: string;
  locale: string;
  runCase: ApiTestRunCase;
  messages: RunDetailMessages;
  statusMessages: TestRunCaseStatusMessages;
};

function ResultItem({
  result,
  statusMessages,
  runLink,
}: {
  result: ApiTestRunResult;
  statusMessages: TestRunCaseStatusMessages;
  runLink?: React.ReactNode;
}) {
  return (
    <li className="border-b-1 dark:border-neutral-700 py-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <RunCaseStatus uid={result.status} />
        <span className="font-semibold">{statusMessages[result.status]}</span>
        {runLink}
        <span className="text-default-500">
          {result.executed_by?.name ?? '-'} ·{' '}
          {result.executed_at ? dayjs(result.executed_at).format('YYYY/MM/DD HH:mm') : ''}
          {result.duration_seconds !== null && ` · ${result.duration_seconds}s`}
        </span>
      </div>
      {result.note && <RichTextView html={result.note} className="mt-1 text-sm" />}
    </li>
  );
}

/** Riwayat hasil di run ini + riwayat test case yang sama di run lain. */
export default function ResultHistory({ projectId, locale, runCase, messages, statusMessages }: Props) {
  const [others, setOthers] = useState<ApiTestRunResult[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCaseHistory(runCase.test_case_id)
      .then((rows) => {
        if (!cancelled) setOthers(rows.filter((row) => row.test_run_case_id !== runCase.id));
      })
      .catch((error: unknown) => {
        logError('Error fetching case history', error);
        if (!cancelled) setOthers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [runCase.id, runCase.test_case_id, runCase.results?.length]);

  const results = runCase.results ?? [];

  return (
    <div className="p-1 sm:p-4 space-y-6">
      <section>
        <h4 className="font-bold mb-2">{messages.resultsInRun}</h4>
        {results.length === 0 ? (
          <p className="text-sm text-default-500">{messages.noResults}</p>
        ) : (
          <ul>
            {results.map((result) => (
              <ResultItem key={result.id} result={result} statusMessages={statusMessages} />
            ))}
          </ul>
        )}
      </section>
      <section>
        <h4 className="font-bold mb-2">{messages.historyOtherRuns}</h4>
        {others === null ? (
          <Spinner size="sm" />
        ) : others.length === 0 ? (
          <p className="text-sm text-default-500">{messages.noResults}</p>
        ) : (
          <ul>
            {others.map((result) => (
              <ResultItem
                key={result.id}
                result={result}
                statusMessages={statusMessages}
                runLink={
                  result.run &&
                  (result.run.is_deleted ? (
                    <span className="text-default-400 line-through">
                      {result.run.name} ({messages.deletedRun})
                    </span>
                  ) : (
                    <Link
                      href={`/projects/${projectId}/runs/${result.run.id}`}
                      locale={locale}
                      className={NextUiLinkClasses}
                    >
                      {result.run.name}
                    </Link>
                  ))
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
