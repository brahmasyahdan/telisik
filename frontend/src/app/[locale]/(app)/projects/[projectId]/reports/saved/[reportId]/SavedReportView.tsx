'use client';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Button, Chip, Skeleton, addToast } from '@heroui/react';
import { ArrowLeft, Download, Lock, Pencil, Trash, Users } from 'lucide-react';
import ReportPanel from '../../ReportPanel';
import ReportBuilderDialog, { type ReportDraft } from '../../ReportBuilderDialog';
import type { FilterOption } from '../../ReportFiltersBar';
import { formatDate } from '../../reportFormat';
import type { ReportPageMessages } from '../../messages';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { deleteSavedReport, exportSavedReport, runSavedReport, updateSavedReport } from '@/lib/api/reports';
import { fetchRuns } from '@/lib/api/runs';
import { fetchTags } from '@/lib/api/tags';
import { isApiError } from '@/lib/api/client';
import { Link, useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import type { ApiReportDataset, ApiSavedReport, ApiSavedReportInput } from '@/types/api';

type Props = ReportPageMessages & { projectId: string; reportId: string; locale: string };

/** Satu report tersimpan: chart dan tabel dengan filter tersimpan, export CSV/PDF, ubah, hapus. */
export default function SavedReportView({ projectId, reportId, locale, ...pageMessages }: Props) {
  const { messages, metricMessages, periodMessages, labels } = pageMessages;
  const context = useContext(TokenContext);
  const router = useRouter();
  const numericProjectId = Number(projectId);
  const [report, setReport] = useState<ApiSavedReport | null>(null);
  const [dataset, setDataset] = useState<ApiReportDataset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [runs, setRuns] = useState<FilterOption[]>([]);
  const [tags, setTags] = useState<FilterOption[]>([]);
  const [draft, setDraft] = useState<ReportDraft | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await runSavedReport(Number(reportId));
      setReport(res.report);
      setDataset(res.data);
    } catch (error: unknown) {
      logError('Error loading saved report', error);
      addToast({ title: 'Error', color: 'danger', description: messages.failedToLoad });
    } finally {
      setIsLoading(false);
    }
  }, [reportId, messages.failedToLoad]);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (isSignedIn) load();
  }, [isSignedIn, load]);

  const openEdit = async () => {
    if (!report) return;
    setDraft({
      name: report.name,
      description: report.description ?? '',
      metric: report.metric,
      chartType: report.chart_type,
      filters: report.filters,
      isShared: report.is_shared,
    });
    setIsEditing(true);
    try {
      const [runPage, tagList] = await Promise.all([
        fetchRuns(numericProjectId, { per_page: 100 }),
        fetchTags(numericProjectId),
      ]);
      setRuns(runPage.data.map((run) => ({ id: run.id, name: run.name })));
      setTags(tagList.map((tag) => ({ id: tag.id, name: tag.name })));
    } catch (error: unknown) {
      logError('Error loading report filter options', error);
    }
  };

  const save = async (payload: ApiSavedReportInput) => {
    if (!report) return;
    try {
      await updateSavedReport(report.id, payload);
      setIsEditing(false);
      addToast({ title: messages.reportSaved, color: 'success' });
      await load();
    } catch (error: unknown) {
      logError('Error saving report', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : messages.failedToSave,
      });
    }
  };

  const remove = async () => {
    if (!report) return;
    try {
      await deleteSavedReport(report.id);
      router.push(`/projects/${projectId}/reports?tab=saved`, { locale });
    } catch (error: unknown) {
      logError('Error deleting report', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  const download = async (format: 'csv' | 'pdf') => {
    if (!report) return;
    try {
      await exportSavedReport(report.id, format, locale);
    } catch (error: unknown) {
      logError('Error exporting report', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  const range = dataset?.range;

  return (
    <div className="container mx-auto max-w-6xl flex-grow px-4 pt-6 sm:px-6">
      <div className="space-y-4 p-3 pb-8">
        <Link
          href={`/projects/${projectId}/reports?tab=saved`}
          locale={locale}
          className="inline-flex items-center gap-1 text-sm text-default-500 hover:text-foreground"
        >
          <ArrowLeft size={14} />
          {messages.backToReports}
        </Link>

        {!report ? (
          <Skeleton className="h-10 w-72 rounded-medium" />
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{report.name}</h1>
                <Chip
                  size="sm"
                  variant="flat"
                  startContent={report.is_shared ? <Users size={12} /> : <Lock size={12} />}
                >
                  {report.is_shared ? messages.shared : messages.private}
                </Chip>
              </div>
              <p className="text-sm text-default-600">
                {metricMessages[report.metric]} · {periodMessages[report.filters.period]}
                {range && (
                  <>
                    {' '}
                    ({formatDate(range.from, locale)} – {formatDate(range.to, locale)})
                  </>
                )}
              </p>
              {report.description && <p className="text-sm text-default-500">{report.description}</p>}
              <p className="text-xs text-default-500">
                {messages.owner}: {report.owner?.name ?? '–'}
                {range && ` · ${messages.timezone}: ${range.timezone}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <AsyncButton
                size="sm"
                variant="bordered"
                startContent={<Download size={14} />}
                onPress={() => download('csv')}
              >
                {messages.exportCsv}
              </AsyncButton>
              <AsyncButton
                size="sm"
                variant="bordered"
                startContent={<Download size={14} />}
                onPress={() => download('pdf')}
              >
                {messages.exportPdf}
              </AsyncButton>
              {report.can_edit && (
                <>
                  <Button size="sm" variant="bordered" startContent={<Pencil size={14} />} onPress={openEdit}>
                    {messages.edit}
                  </Button>
                  <Button
                    size="sm"
                    variant="light"
                    color="danger"
                    startContent={<Trash size={14} />}
                    onPress={() => setIsDeleting(true)}
                  >
                    {messages.delete}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        <ReportPanel
          title={report ? metricMessages[report.metric] : messages.reports}
          dataset={dataset}
          chartType={report?.chart_type ?? 'table'}
          isLoading={isLoading}
          labels={labels}
          locale={locale}
          projectId={projectId}
          messages={messages}
          showBoth
        />
      </div>

      {draft && (
        <ReportBuilderDialog
          isOpen={isEditing}
          isEdit
          initial={draft}
          projectId={projectId}
          locale={locale}
          runs={runs}
          tags={tags}
          onCancel={() => setIsEditing(false)}
          onSubmit={save}
          {...pageMessages}
        />
      )}

      <DeleteConfirmDialog
        isOpen={isDeleting}
        onCancel={() => setIsDeleting(false)}
        onConfirm={remove}
        closeText={messages.cancel}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
