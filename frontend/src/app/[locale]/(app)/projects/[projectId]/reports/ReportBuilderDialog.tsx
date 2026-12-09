'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
  Switch,
  Textarea,
} from '@heroui/react';
import ReportFiltersBar, { type FilterOption } from './ReportFiltersBar';
import ReportPanel from './ReportPanel';
import { DEFAULT_FILTERS, isFilterComplete } from './reportFormat';
import type { ReportPageMessages } from './messages';
import AsyncButton from '@/components/AsyncButton';
import { fetchReportDataset } from '@/lib/api/reports';
import { logError } from '@/utils/errorHandler';
import {
  METRIC_CHART_TYPES,
  REPORT_METRICS,
  type ApiReportDataset,
  type ApiReportFilters,
  type ApiSavedReportInput,
  type ReportChartTypeUid,
  type ReportMetricUid,
} from '@/types/api';

export type ReportDraft = {
  name: string;
  description: string;
  metric: ReportMetricUid;
  chartType: ReportChartTypeUid;
  filters: ApiReportFilters;
  isShared: boolean;
};

export function emptyDraft(metric: ReportMetricUid = 'execution_trend', filters = DEFAULT_FILTERS): ReportDraft {
  return { name: '', description: '', metric, chartType: METRIC_CHART_TYPES[metric][0], filters, isShared: false };
}

type Props = ReportPageMessages & {
  isOpen: boolean;
  isEdit: boolean;
  initial: ReportDraft;
  projectId: string;
  locale: string;
  runs: FilterOption[];
  tags: FilterOption[];
  onCancel: () => void;
  onSubmit: (payload: ApiSavedReportInput & { name: string; metric: ReportMetricUid }) => Promise<void>;
};

/** Report builder: nama, metrik, tipe chart, filter, berbagi, dengan pratinjau data sebenarnya. */
export default function ReportBuilderDialog({
  isOpen,
  isEdit,
  initial,
  projectId,
  locale,
  runs,
  tags,
  onCancel,
  onSubmit,
  messages,
  metricMessages,
  periodMessages,
  chartTypeMessages,
  labels,
}: Props) {
  const [draft, setDraft] = useState<ReportDraft>(initial);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [preview, setPreview] = useState<ApiReportDataset | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const previewSeq = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(initial);
    setIsSubmitted(false);
    setPreview(null);
  }, [isOpen, initial]);

  const numericProjectId = Number(projectId);
  const filtersKey = JSON.stringify(draft.filters);
  useEffect(() => {
    if (!isOpen || !isFilterComplete(draft.filters)) return;
    const seq = ++previewSeq.current;
    setIsPreviewLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await fetchReportDataset(numericProjectId, draft.metric, draft.filters);
        if (seq === previewSeq.current) setPreview(data);
      } catch (error: unknown) {
        logError('Error loading report preview', error);
      } finally {
        if (seq === previewSeq.current) setIsPreviewLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
    // filtersKey mewakili draft.filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, numericProjectId, draft.metric, filtersKey]);

  const update = <K extends keyof ReportDraft>(key: K, value: ReportDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const setMetric = (metric: ReportMetricUid) =>
    setDraft((current) => ({
      ...current,
      metric,
      chartType: METRIC_CHART_TYPES[metric].includes(current.chartType)
        ? current.chartType
        : METRIC_CHART_TYPES[metric][0],
    }));

  const nameMissing = draft.name.trim() === '';
  const filtersIncomplete = !isFilterComplete(draft.filters);
  const isTimeSeries = ['execution_trend', 'pass_rate_trend', 'bug_trend'].includes(draft.metric);

  const submit = async () => {
    setIsSubmitted(true);
    if (nameMissing || filtersIncomplete) return;
    await onSubmit({
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      metric: draft.metric,
      chart_type: draft.chartType,
      filters: draft.filters,
      is_shared: draft.isShared,
    });
  };

  return (
    <Modal isOpen={isOpen} onOpenChange={(open) => !open && onCancel()} size="5xl" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader>{isEdit ? messages.editReport : messages.newReport}</ModalHeader>
        <ModalBody className="gap-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              size="sm"
              variant="bordered"
              label={messages.name}
              isRequired
              autoFocus
              maxLength={255}
              value={draft.name}
              onValueChange={(value) => update('name', value)}
              isInvalid={isSubmitted && nameMissing}
              errorMessage={isSubmitted && nameMissing ? messages.pleaseEnterName : undefined}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                size="sm"
                variant="bordered"
                label={messages.metric}
                selectedKeys={[draft.metric]}
                disallowEmptySelection
                onSelectionChange={(keys) => {
                  const key = Array.from(keys as Set<string>)[0] as ReportMetricUid | undefined;
                  if (key) setMetric(key);
                }}
              >
                {REPORT_METRICS.map((metric) => (
                  <SelectItem key={metric}>{metricMessages[metric]}</SelectItem>
                ))}
              </Select>
              <Select
                size="sm"
                variant="bordered"
                label={messages.chartType}
                selectedKeys={[draft.chartType]}
                disallowEmptySelection
                onSelectionChange={(keys) => {
                  const key = Array.from(keys as Set<string>)[0] as ReportChartTypeUid | undefined;
                  if (key) update('chartType', key);
                }}
              >
                {METRIC_CHART_TYPES[draft.metric].map((type) => (
                  <SelectItem key={type}>{chartTypeMessages[type]}</SelectItem>
                ))}
              </Select>
            </div>
          </div>
          <Textarea
            size="sm"
            variant="bordered"
            label={messages.description}
            minRows={1}
            maxLength={5000}
            value={draft.description}
            onValueChange={(value) => update('description', value)}
          />
          <ReportFiltersBar
            filters={draft.filters}
            onChange={(filters) => update('filters', filters)}
            runs={runs}
            tags={tags}
            messages={messages}
            periodMessages={periodMessages}
            showInterval={isTimeSeries}
            showReset={false}
          />
          <Switch size="sm" isSelected={draft.isShared} onValueChange={(value) => update('isShared', value)}>
            {messages.shareWithProject}
          </Switch>
          <ReportPanel
            title={`${messages.preview}: ${metricMessages[draft.metric]}`}
            dataset={preview?.metric === draft.metric ? preview : null}
            chartType={draft.chartType}
            isLoading={isPreviewLoading || filtersIncomplete}
            labels={labels}
            locale={locale}
            projectId={projectId}
            messages={messages}
          />
        </ModalBody>
        <ModalFooter>
          <Button variant="light" size="sm" onPress={onCancel}>
            {messages.cancel}
          </Button>
          <AsyncButton color="primary" size="sm" onPress={submit}>
            {messages.save}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
