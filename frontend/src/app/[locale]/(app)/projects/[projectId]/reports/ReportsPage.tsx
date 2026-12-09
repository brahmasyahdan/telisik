'use client';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Tab, Tabs, addToast } from '@heroui/react';
import { Plus } from 'lucide-react';
import ReportFiltersBar, { type FilterOption } from './ReportFiltersBar';
import { BugsTab, ExecutionTab, TestersTab } from './ReportTabs';
import ReportBuilderDialog, { emptyDraft, type ReportDraft } from './ReportBuilderDialog';
import SavedReportsList from './SavedReportsList';
import { DEFAULT_FILTERS, isFilterComplete } from './reportFormat';
import type { ReportPageMessages } from './messages';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import {
  createSavedReport,
  deleteSavedReport,
  fetchBugReport,
  fetchExecutionReport,
  fetchSavedReports,
  fetchTesterReport,
  updateSavedReport,
} from '@/lib/api/reports';
import { fetchRuns } from '@/lib/api/runs';
import { fetchTags } from '@/lib/api/tags';
import { isApiError } from '@/lib/api/client';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import type {
  ApiBugReport,
  ApiExecutionReport,
  ApiReportFilters,
  ApiSavedReport,
  ApiSavedReportInput,
  ApiTesterReport,
  ReportChartTypeUid,
  ReportMetricUid,
} from '@/types/api';

type TabKey = 'execution' | 'testers' | 'bugs' | 'saved';
const TABS: TabKey[] = ['execution', 'testers', 'bugs', 'saved'];

type Props = ReportPageMessages & { projectId: string; locale: string };

export default function ReportsPage({ projectId, locale, ...pageMessages }: Props) {
  const { messages, metricMessages, periodMessages, labels } = pageMessages;
  const context = useContext(TokenContext);
  const router = useRouter();
  const searchParams = useSearchParams();
  const numericProjectId = Number(projectId);
  const canReport = context.isAdmin() || context.isProjectReporter(numericProjectId);
  const isSignedIn = context.isSignedIn();

  const initialTab = searchParams.get('tab') as TabKey | null;
  const [tab, setTab] = useState<TabKey>(initialTab && TABS.includes(initialTab) ? initialTab : 'execution');
  const [filters, setFilters] = useState<ApiReportFilters>(DEFAULT_FILTERS);
  const [runs, setRuns] = useState<FilterOption[]>([]);
  const [tags, setTags] = useState<FilterOption[]>([]);
  const [execution, setExecution] = useState<ApiExecutionReport | null>(null);
  const [testers, setTesters] = useState<ApiTesterReport | null>(null);
  const [bugs, setBugs] = useState<ApiBugReport | null>(null);
  const [saved, setSaved] = useState<ApiSavedReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [builder, setBuilder] = useState<{ draft: ReportDraft; report: ApiSavedReport | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApiSavedReport | null>(null);
  const loadSeq = useRef(0);

  useEffect(() => {
    if (!isSignedIn) return;
    Promise.all([fetchRuns(numericProjectId, { per_page: 100 }), fetchTags(numericProjectId)])
      .then(([runPage, tagList]) => {
        setRuns(runPage.data.map((run) => ({ id: run.id, name: run.name })));
        setTags(tagList.map((tag) => ({ id: tag.id, name: tag.name })));
      })
      .catch((error: unknown) => logError('Error loading report filter options', error));
  }, [isSignedIn, numericProjectId]);

  const filtersKey = JSON.stringify(filters);
  const load = useCallback(async () => {
    if (tab !== 'saved' && !isFilterComplete(filters)) return;
    const seq = ++loadSeq.current;
    setIsLoading(true);
    try {
      if (tab === 'execution') {
        const data = await fetchExecutionReport(numericProjectId, filters);
        if (seq === loadSeq.current) setExecution(data);
      } else if (tab === 'testers') {
        const data = await fetchTesterReport(numericProjectId, filters);
        if (seq === loadSeq.current) setTesters(data);
      } else if (tab === 'bugs') {
        const data = await fetchBugReport(numericProjectId, filters);
        if (seq === loadSeq.current) setBugs(data);
      } else {
        const data = await fetchSavedReports(numericProjectId);
        if (seq === loadSeq.current) setSaved(data);
      }
    } catch (error: unknown) {
      logError('Error loading report', error);
      if (seq === loadSeq.current) {
        addToast({ title: 'Error', color: 'danger', description: messages.failedToLoad });
      }
    } finally {
      if (seq === loadSeq.current) setIsLoading(false);
    }
    // filtersKey mewakili filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, numericProjectId, filtersKey, messages.failedToLoad]);

  useEffect(() => {
    if (isSignedIn) load();
  }, [isSignedIn, load]);

  const changeTab = (key: TabKey) => {
    setTab(key);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', key);
    window.history.replaceState(window.history.state, '', url);
  };

  const openSaveAs = useMemo(
    () =>
      canReport
        ? (metric: ReportMetricUid, chartType: ReportChartTypeUid) =>
            setBuilder({ draft: { ...emptyDraft(metric, filters), chartType }, report: null })
        : null,
    [canReport, filters]
  );

  const submitBuilder = async (payload: ApiSavedReportInput & { name: string; metric: ReportMetricUid }) => {
    try {
      if (builder?.report) {
        await updateSavedReport(builder.report.id, payload);
        setBuilder(null);
        addToast({ title: messages.reportSaved, color: 'success' });
        await load();
      } else {
        const report = await createSavedReport(numericProjectId, payload);
        setBuilder(null);
        addToast({ title: messages.reportSaved, color: 'success' });
        router.push(`/projects/${projectId}/reports/saved/${report.id}`, { locale });
      }
    } catch (error: unknown) {
      logError('Error saving report', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : messages.failedToSave,
      });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSavedReport(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (error: unknown) {
      logError('Error deleting report', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  const common = { isLoading, labels, locale, projectId, messages, metricMessages, onSave: openSaveAs };

  return (
    <div className="container mx-auto max-w-6xl flex-grow px-4 pt-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <h3 className="font-bold">{messages.reports}</h3>
        {tab === 'saved' && (
          <AsyncButton
            size="sm"
            color="primary"
            startContent={<Plus size={16} />}
            isDisabled={!canReport}
            onPress={() => setBuilder({ draft: emptyDraft('execution_trend', filters), report: null })}
          >
            {messages.newReport}
          </AsyncButton>
        )}
      </div>

      <div className="space-y-4 px-3 pb-8">
        <Tabs
          aria-label={messages.reports}
          selectedKey={tab}
          onSelectionChange={(key) => changeTab(key as TabKey)}
          classNames={{ base: 'max-w-full overflow-x-auto' }}
        >
          <Tab key="execution" title={messages.execution} />
          <Tab key="testers" title={messages.testers} />
          <Tab key="bugs" title={messages.bugs} />
          <Tab key="saved" title={messages.savedReports} />
        </Tabs>

        {tab !== 'saved' && (
          <ReportFiltersBar
            filters={filters}
            onChange={setFilters}
            runs={runs}
            tags={tags}
            messages={messages}
            periodMessages={periodMessages}
          />
        )}

        {tab === 'execution' && <ExecutionTab data={execution} {...common} />}
        {tab === 'testers' && <TestersTab data={testers} {...common} />}
        {tab === 'bugs' && <BugsTab data={bugs} {...common} />}
        {tab === 'saved' && (
          <SavedReportsList
            reports={saved}
            isLoading={isLoading}
            projectId={projectId}
            locale={locale}
            messages={messages}
            metricMessages={metricMessages}
            periodMessages={periodMessages}
            onEdit={(report) =>
              setBuilder({
                report,
                draft: {
                  name: report.name,
                  description: report.description ?? '',
                  metric: report.metric,
                  chartType: report.chart_type,
                  filters: report.filters,
                  isShared: report.is_shared,
                },
              })
            }
            onDelete={setDeleteTarget}
          />
        )}
      </div>

      <ReportBuilderDialog
        isOpen={builder !== null}
        isEdit={!!builder?.report}
        initial={builder?.draft ?? emptyDraft()}
        projectId={projectId}
        locale={locale}
        runs={runs}
        tags={tags}
        onCancel={() => setBuilder(null)}
        onSubmit={submitBuilder}
        {...pageMessages}
      />

      <DeleteConfirmDialog
        isOpen={deleteTarget !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        closeText={messages.cancel}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
