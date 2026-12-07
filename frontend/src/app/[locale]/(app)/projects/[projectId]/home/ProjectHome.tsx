'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
import { Card, CardBody, Chip, Divider } from '@heroui/react';
import { Folder, Clipboard, FlaskConical, Tag, Bug } from 'lucide-react';
import { useTheme } from 'next-themes';
import dayjs from 'dayjs';
import { HomeMessages } from './page';
import TestTypesChart from './TestTypesDonutChart';
import TestPriorityChart from './TestPriorityDonutChart';
import TestProgressBarChart from './TestProgressColumnChart';
import { TokenContext } from '@/utils/TokenProvider';
import { fetchProject } from '@/lib/api/projects';
import { fetchDashboard } from '@/lib/api/runs';
import { title, subtitle } from '@/components/primitives';
import RunProgressBar from '@/components/RunProgressBar';
import PageLoading from '@/components/PageLoading';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { bugSeverities, testRunCaseStatus } from '@/config/selection';
import { TestRunCaseStatusMessages } from '@/types/status';
import { TestTypeMessages } from '@/types/testType';
import { PriorityMessages } from '@/types/priority';
import type { ApiDashboard, ApiProject } from '@/types/api';
import type { BugSeverityMessages } from '@/types/bug';
import { logError } from '@/utils/errorHandler';

type Props = {
  projectId: string;
  locale: string;
  messages: HomeMessages;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  testTypeMessages: TestTypeMessages;
  priorityMessages: PriorityMessages;
  severityMessages: BugSeverityMessages;
};

export function ProjectHome({
  projectId,
  locale,
  messages,
  testRunCaseStatusMessages,
  testTypeMessages,
  priorityMessages,
  severityMessages,
}: Props) {
  const context = useContext(TokenContext);
  const { theme } = useTheme();
  const [project, setProject] = useState<ApiProject | null>(null);
  const [dashboard, setDashboard] = useState<ApiDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (!isSignedIn) return;
    const numericProjectId = Number(projectId);
    Promise.all([fetchProject(numericProjectId), fetchDashboard(numericProjectId)])
      .then(([projectData, dashboardData]) => {
        setProject(projectData);
        setDashboard(dashboardData);
      })
      .catch((error: unknown) => logError('Error fetching dashboard', error))
      .finally(() => setIsLoading(false));
  }, [isSignedIn, projectId]);

  const activeBugs = dashboard?.bugs.active ?? 0;

  const { progressSeries, progressCategories } = useMemo(() => {
    const activity = dashboard?.activity ?? [];
    return {
      progressCategories: activity.map((day) => day.date),
      progressSeries: testRunCaseStatus
        .filter((status) => status.uid !== 'untested')
        .map((status) => ({
          name: testRunCaseStatusMessages[status.uid],
          data: activity.map((day) => day[status.uid as Exclude<typeof status.uid, 'untested'>] ?? 0),
        })),
    };
  }, [dashboard, testRunCaseStatusMessages]);

  if (isLoading) {
    return <PageLoading />;
  }

  return (
    <div className="container mx-auto max-w-5xl pt-6 px-4 sm:px-6 flex-grow">
      <h1 className={title({ size: 'sm' })}>{project?.name}</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <Chip variant="flat" startContent={<Folder size={16} />} className="px-3">
          {dashboard?.folders_count ?? 0} {messages.folders}
        </Chip>
        <Chip variant="flat" startContent={<Clipboard size={16} />} className="px-3">
          {dashboard?.cases.total ?? 0} {messages.testCases}
        </Chip>
        <Chip variant="flat" startContent={<FlaskConical size={16} />} className="px-3">
          {dashboard?.runs.total ?? 0} {messages.testRuns} ({dashboard?.runs.active ?? 0} {messages.activeRuns})
        </Chip>
        <Chip variant="flat" startContent={<Tag size={16} />} className="px-3">
          {dashboard?.tags_count ?? 0} {messages.tags}
        </Chip>
        <Chip
          variant="flat"
          color={activeBugs > 0 ? 'danger' : 'default'}
          startContent={<Bug size={16} />}
          className="px-3"
        >
          <Link href={`/projects/${projectId}/bugs`} locale={locale}>
            {activeBugs} {messages.activeBugs}
          </Link>
        </Chip>
      </div>

      {project?.description && (
        <Card className="mt-3 bg-neutral-100 dark:bg-neutral-700 dark:text-white" shadow="none">
          <CardBody>
            <p className="whitespace-pre-wrap">{project.description}</p>
          </CardBody>
        </Card>
      )}

      <Divider className="my-8" />
      <h2 className={subtitle()}>{messages.recentRuns}</h2>
      {dashboard && dashboard.runs.recent.length === 0 && <p className="text-sm text-default-500">{messages.noRuns}</p>}
      <ul className="space-y-3">
        {dashboard?.runs.recent.map((run) => (
          <li key={run.id} className="flex flex-col sm:flex-row sm:items-center gap-2">
            <Link
              href={`/projects/${projectId}/runs/${run.id}`}
              locale={locale}
              className={`${NextUiLinkClasses} sm:w-64 truncate`}
            >
              {run.name}
            </Link>
            <div className="flex items-center gap-2 flex-grow">
              <RunProgressBar progress={run.progress} statusMessages={testRunCaseStatusMessages} />
              <span className="text-xs text-default-500 whitespace-nowrap">
                {run.progress.executed}/{run.progress.total}
                {run.updated_at && ` · ${dayjs(run.updated_at).format('YYYY/MM/DD')}`}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <Divider className="my-8" />
      <h2 className={subtitle()}>{messages.bugsBySeverity}</h2>
      {dashboard && activeBugs === 0 && <p className="text-sm text-default-500">{messages.noActiveBugs}</p>}
      {activeBugs > 0 && (
        <div className="space-y-2 max-w-xl">
          {bugSeverities.map((severity) => {
            const count = dashboard?.bugs.active_by_severity[severity.uid] ?? 0;
            return (
              <div key={severity.uid} className="flex items-center gap-3 text-sm">
                <span className="w-20 shrink-0">{severityMessages[severity.uid]}</span>
                <div className="h-2 flex-grow rounded-full bg-default-100 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(count / activeBugs) * 100}%`, backgroundColor: severity.chartColor }}
                  />
                </div>
                <span className="w-8 text-right text-default-500">{count}</span>
              </div>
            );
          })}
        </div>
      )}

      <Divider className="my-8" />
      <h2 className={subtitle()}>{messages.activity}</h2>
      <div style={{ height: '18rem' }}>
        <TestProgressBarChart progressSeries={progressSeries} progressCategories={progressCategories} theme={theme} />
      </div>

      <Divider className="my-12" />
      <h2 className={subtitle()}>{messages.testClassification}</h2>
      <div className="flex flex-col md:flex-row gap-6 pb-20">
        <div className="w-full md:w-1/2" style={{ height: '18rem' }}>
          <h3>{messages.byType}</h3>
          <TestTypesChart
            typesCounts={dashboard?.cases.by_type ?? {}}
            testTypeMessages={testTypeMessages}
            theme={theme}
          />
        </div>
        <div className="w-full md:w-1/2" style={{ height: '18rem' }}>
          <h3>{messages.byPriority}</h3>
          <TestPriorityChart
            priorityCounts={dashboard?.cases.by_priority ?? {}}
            priorityMessages={priorityMessages}
            theme={theme}
          />
        </div>
      </div>
    </div>
  );
}
