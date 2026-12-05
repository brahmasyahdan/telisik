'use client';
import { useEffect, useState, useContext, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Tabs, Tab, Spinner, Alert } from '@heroui/react';
import CaseDetail from './CaseDetail';
import RunCaseAttachments from './RunCaseAttachments';
import RecordResultForm from './RecordResultForm';
import ResultHistory from './ResultHistory';
import RunCaseBugs, { CreateBugButton } from './RunCaseBugs';
import Comments from '@/components/Comments';
import { TokenContext } from '@/utils/TokenProvider';
import { fetchRunCase } from '@/lib/api/runs';
import { logError } from '@/utils/errorHandler';
import type { ApiTestRunCase, ApiTestRunResult } from '@/types/api';
import type { RunDetailMessages } from '@/types/run';
import type { PriorityMessages } from '@/types/priority';
import type { TestTypeMessages } from '@/types/testType';
import type { CommentMessages } from '@/types/comment';
import type { AttachmentMessages } from '@/types/attachment';
import type { TestRunCaseStatusMessages } from '@/types/status';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';

type Props = {
  projectId: string;
  runCaseId: string;
  locale: string;
  messages: RunDetailMessages;
  testTypeMessages: TestTypeMessages;
  priorityMessages: PriorityMessages;
  statusMessages: TestRunCaseStatusMessages;
  commentMessages: CommentMessages;
  attachmentMessages: AttachmentMessages;
  severityMessages: BugSeverityMessages;
  bugStatusMessages: BugStatusMessages;
};

const TABS = ['caseDetail', 'comments', 'attachments', 'history', 'bugs'];

export default function RunCaseDetailPane({
  projectId,
  runCaseId,
  locale,
  messages,
  testTypeMessages,
  priorityMessages,
  statusMessages,
  commentMessages,
  attachmentMessages,
  severityMessages,
  bugStatusMessages,
}: Props) {
  const context = useContext(TokenContext);
  const searchParams = useSearchParams();
  const [selectedTab, setSelectedTab] = useState('caseDetail');
  const [runCase, setRunCase] = useState<ApiTestRunCase | null>(null);
  const [isFetching, setIsFetching] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const canReport = context.isProjectReporter(Number(projectId));

  useEffect(() => {
    const tab = searchParams.get('tab');
    setSelectedTab(tab && TABS.includes(tab) ? tab : 'caseDetail');
  }, [searchParams]);

  const load = useCallback(async () => {
    try {
      setRunCase(await fetchRunCase(Number(runCaseId)));
      setIsNotFound(false);
    } catch (error: unknown) {
      logError('Error fetching run case', error);
      setIsNotFound(true);
    } finally {
      setIsFetching(false);
    }
  }, [runCaseId]);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (!isSignedIn || !Number(runCaseId)) return;
    setIsFetching(true);
    load();
  }, [isSignedIn, runCaseId, load]);

  const onRecorded = (result: ApiTestRunResult) => {
    setRunCase((current) =>
      current
        ? {
            ...current,
            status: result.status,
            last_executed_at: result.executed_at,
            last_executed_by: result.executed_by ?? current.last_executed_by,
            results: [result, ...(current.results ?? [])],
          }
        : current
    );
  };

  if (isFetching) {
    return (
      <div className="flex justify-center p-6">
        <Spinner size="sm" />
      </div>
    );
  }
  if (isNotFound || !runCase || !runCase.test_case) {
    return (
      <div className="p-4">
        <Alert color="warning" title={messages.notFound} />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col p-3">
      <Tabs
        aria-label="Run case detail"
        size="sm"
        selectedKey={selectedTab}
        onSelectionChange={(key) => setSelectedTab(String(key))}
      >
        <Tab key="caseDetail" title={messages.caseDetail}>
          <div className="p-1 sm:p-4 space-y-6">
            {runCase.status === 'failed' && canReport && (
              <Alert
                color="danger"
                variant="faded"
                title={messages.failedCreateBugHint}
                endContent={
                  <CreateBugButton
                    projectId={projectId}
                    runCaseId={runCase.id}
                    locale={locale}
                    isDisabled={!canReport}
                    label={messages.createBug}
                  />
                }
              />
            )}
            <RecordResultForm
              runCase={runCase}
              isDisabled={!canReport}
              messages={messages}
              statusMessages={statusMessages}
              onRecorded={onRecorded}
            />
            <CaseDetail
              projectId={projectId}
              runCase={runCase}
              testCase={runCase.test_case}
              locale={locale}
              messages={messages}
              testTypeMessages={testTypeMessages}
              priorityMessages={priorityMessages}
            />
          </div>
        </Tab>
        <Tab key="comments" title={`${messages.comments} (${runCase.comments_count ?? 0})`}>
          <Comments
            projectId={projectId}
            commentableType="run-cases"
            commentableId={runCase.id}
            messages={commentMessages}
          />
        </Tab>
        <Tab key="attachments" title={messages.attachments}>
          <RunCaseAttachments
            runCaseId={runCase.id}
            attachments={runCase.attachments ?? []}
            isDisabled={!canReport}
            messages={attachmentMessages}
            onChange={(attachments) => setRunCase({ ...runCase, attachments })}
          />
        </Tab>
        <Tab key="history" title={messages.history}>
          <ResultHistory
            runCase={runCase}
            locale={locale}
            projectId={projectId}
            messages={messages}
            statusMessages={statusMessages}
          />
        </Tab>
        <Tab key="bugs" title={`${messages.bugs} (${runCase.bugs_count ?? 0})`}>
          <RunCaseBugs
            projectId={projectId}
            runCaseId={runCase.id}
            locale={locale}
            canReport={canReport}
            messages={messages}
            severityMessages={severityMessages}
            bugStatusMessages={bugStatusMessages}
          />
        </Tab>
      </Tabs>
    </div>
  );
}
