import { useTranslations } from 'next-intl';
import RunEditor from './RunEditor';
import type { RunForecastMessages } from './RunForecast';
import ResizablePanes from '@/components/ResizablePane';
import { RunMessages } from '@/types/run';
import { BUG_LINK_MESSAGE_KEYS } from '@/types/bugLink';
import { pickMessages, pickRecord } from '@/utils/messages';
import { PriorityMessages } from '@/types/priority';
import { RunStatusMessages, TestRunCaseStatusMessages } from '@/types/status';

export default function RunLayout({
  children,
  params: { projectId, runId, locale },
}: {
  children: React.ReactNode;
  params: { projectId: string; runId: string; locale: string };
}) {
  const t = useTranslations('Run');
  const messages: RunMessages = {
    backToRuns: t('back_to_runs'),
    updating: t('updating'),
    update: t('update'),
    updatedTestRun: t('updated_test_run'),
    export: t('export'),
    progress: t('progress'),
    refresh: t('refresh'),
    id: t('id'),
    title: t('title'),
    pleaseEnter: t('please_enter'),
    description: t('description'),
    priority: t('priority'),
    actions: t('actions'),
    status: t('status'),
    dueDate: t('due_date'),
    selectTestCase: t('select_test_case'),
    testCaseSelection: t('test_case_selection'),
    includeInRun: t('include_in_run'),
    excludeFromRun: t('exclude_from_run'),
    deletedCasesTitle: t('deleted_cases_title'),
    deletedCasesHint: t('deleted_cases_hint'),
    removedOnSave: t('removed_on_save'),
    noCasesFound: t('no_cases_found'),
    areYouSureLeave: t('are_you_sure_leave'),
    type: t('type'),
    close: t('close'),
    filter: t('filter'),
    clearAll: t('clear_all'),
    apply: t('apply'),
    selectStatus: t('select_status'),
    pleaseSave: t('please_save'),
    caseTitleOrDescription: t('case_title_or_description'),
    selected: t('selected'),
    tags: t('tags'),
    selectTags: t('select_tags'),
    comments: t('comments'),
    assignee: t('assignee'),
    unassigned: t('unassigned'),
    assignTo: t('assign_to'),
    assignedToMe: t('assigned_to_me'),
    assignSelected: t('assign_selected'),
    filterByAssignee: t('filter_by_assignee'),
    selectAssignee: t('select_assignee'),
    searchAssignee: t('search_assignee'),
    setStatus: t('set_status'),
    resultRecorded: t('result_recorded'),
    failedToSave: t('failed_to_save'),
    passRate: t('pass_rate'),
    executed: t('executed'),
  };

  const rpt = useTranslations('Reports');
  const forecastMessages: RunForecastMessages = {
    forecast: rpt('forecast'),
    forecastHint: rpt('forecast_hint'),
    velocity: rpt('velocity'),
    casesPerDay: rpt('cases_per_day'),
    remaining: rpt('remaining'),
    estimatedCompletion: rpt('estimated_completion'),
    dueDate: rpt('due_date'),
    states: pickRecord(useTranslations('ForecastState'), [
      'empty',
      'not_started',
      'completed',
      'no_due_date',
      'overdue',
      'at_risk',
      'on_track',
    ] as const),
  };

  const rst = useTranslations('RunStatus');
  const runStatusMessages: RunStatusMessages = {
    new: rst('new'),
    in_progress: rst('in_progress'),
    under_review: rst('under_review'),
    rejected: rst('rejected'),
    done: rst('done'),
    closed: rst('closed'),
  };

  const rcst = useTranslations('RunCaseStatus');
  const testRunCaseStatusMessages: TestRunCaseStatusMessages = {
    untested: rcst('untested'),
    passed: rcst('passed'),
    failed: rcst('failed'),
    blocked: rcst('blocked'),
    retest: rcst('retest'),
    skipped: rcst('skipped'),
  };

  const pt = useTranslations('Priority');
  const priorityMessages: PriorityMessages = {
    critical: pt('critical'),
    high: pt('high'),
    medium: pt('medium'),
    low: pt('low'),
  };

  return (
    <ResizablePanes
      mobileDetailPattern={String.raw`/cases/\d+$`}
      mobileBackLabel={t('back_to_run')}
      leftPane={
        <RunEditor
          projectId={projectId}
          runId={runId}
          messages={messages}
          runStatusMessages={runStatusMessages}
          testRunCaseStatusMessages={testRunCaseStatusMessages}
          priorityMessages={priorityMessages}
          linkMessages={pickMessages(useTranslations('BugLinks'), BUG_LINK_MESSAGE_KEYS)}
          forecastMessages={forecastMessages}
          locale={locale}
        />
      }
      rightPane={children}
    />
  );
}
