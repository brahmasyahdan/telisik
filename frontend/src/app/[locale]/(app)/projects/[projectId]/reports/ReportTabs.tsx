'use client';
import { Button } from '@heroui/react';
import { Save } from 'lucide-react';
import ReportPanel from './ReportPanel';
import StatTile from './StatTile';
import { formatDuration, formatHours, formatNumber, formatPercent, type ReportLabels } from './reportFormat';
import type {
  ApiBugReport,
  ApiExecutionReport,
  ApiReportDataset,
  ApiTesterReport,
  ReportChartTypeUid,
  ReportMetricUid,
} from '@/types/api';
import { METRIC_CHART_TYPES } from '@/types/api';
import type { ReportsMessages } from '@/types/report';

type Common = {
  isLoading: boolean;
  labels: ReportLabels;
  locale: string;
  projectId: string;
  messages: ReportsMessages;
  metricMessages: Record<ReportMetricUid, string>;
  /** Simpan metrik ini sebagai report (null = tidak boleh). */
  onSave: ((metric: ReportMetricUid, chartType: ReportChartTypeUid) => void) | null;
};

function Panel({
  metric,
  dataset,
  hint,
  chartType,
  common,
}: {
  metric: ReportMetricUid;
  dataset: ApiReportDataset | null | undefined;
  hint?: string;
  chartType?: ReportChartTypeUid;
  common: Common;
}) {
  const type = chartType ?? METRIC_CHART_TYPES[metric][0];
  const title = common.metricMessages[metric];
  return (
    <ReportPanel
      title={title}
      hint={hint}
      dataset={dataset ?? null}
      chartType={type}
      isLoading={common.isLoading}
      labels={common.labels}
      locale={common.locale}
      projectId={common.projectId}
      messages={common.messages}
      actions={
        common.onSave && (
          <Button
            size="sm"
            variant="light"
            isIconOnly
            aria-label={`${common.messages.saveAsReport}: ${title}`}
            title={common.messages.saveAsReport}
            onPress={() => common.onSave?.(metric, type)}
          >
            <Save size={16} />
          </Button>
        )
      }
    />
  );
}

function Tiles({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}

export function ExecutionTab({ data, ...common }: Common & { data: ApiExecutionReport | null }) {
  const { messages, locale, labels } = common;
  const summary = data?.summary;
  return (
    <div className="space-y-4">
      <Tiles>
        <StatTile
          testId="kpi-executions"
          label={messages.executions}
          value={summary ? formatNumber(summary.executions, locale) : '–'}
          detail={
            summary ? `${formatNumber(summary.run_cases, locale)} ${messages.executedCases.toLowerCase()}` : undefined
          }
        />
        <StatTile
          testId="kpi-pass-rate"
          label={messages.passRate}
          value={formatPercent(summary?.pass_rate ?? null, locale)}
        />
        <StatTile
          label={messages.avgDuration}
          value={formatDuration(summary?.avg_duration_seconds ?? null, labels.units)}
        />
        <StatTile label={messages.activeTesters} value={summary ? formatNumber(summary.testers, locale) : '–'} />
      </Tiles>
      <Panel metric="execution_trend" dataset={data?.trend} hint={messages.executionHint} common={common} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel metric="pass_rate_trend" dataset={data?.pass_rate} common={common} />
        <Panel metric="status_distribution" dataset={data?.distribution} common={common} />
      </div>
      <Panel
        metric="run_progress"
        dataset={data?.runs}
        hint={messages.runProgressHint}
        chartType="table"
        common={common}
      />
    </div>
  );
}

export function TestersTab({ data, ...common }: Common & { data: ApiTesterReport | null }) {
  const { messages, locale, labels } = common;
  const summary = data?.summary;
  return (
    <div className="space-y-4">
      <Tiles>
        <StatTile label={messages.activeTesters} value={summary ? formatNumber(summary.testers, locale) : '–'} />
        <StatTile label={messages.executions} value={summary ? formatNumber(summary.executions, locale) : '–'} />
        <StatTile label={messages.passRate} value={formatPercent(summary?.pass_rate ?? null, locale)} />
        <StatTile
          label={messages.avgDuration}
          value={formatDuration(summary?.avg_duration_seconds ?? null, labels.units)}
        />
      </Tiles>
      <Panel metric="tester_activity" dataset={data?.testers} hint={messages.executionHint} common={common} />
    </div>
  );
}

export function BugsTab({ data, ...common }: Common & { data: ApiBugReport | null }) {
  const { messages, locale, labels } = common;
  const summary = data?.summary;
  return (
    <div className="space-y-4">
      <Tiles>
        <StatTile
          testId="kpi-bugs-created"
          label={messages.bugsCreated}
          value={summary ? formatNumber(summary.created, locale) : '–'}
          detail={messages.inRange}
        />
        <StatTile
          label={messages.bugsResolved}
          value={summary ? formatNumber(summary.resolved, locale) : '–'}
          detail={messages.inRange}
        />
        <StatTile
          label={messages.activeBugs}
          value={summary ? formatNumber(summary.active, locale) : '–'}
          detail={
            summary
              ? `${formatNumber(summary.active_critical, locale)} ${messages.criticalActive} · ${messages.now}`
              : undefined
          }
        />
        <StatTile
          testId="kpi-avg-resolution"
          label={messages.avgResolution}
          value={formatHours(summary?.avg_resolution_hours ?? null, locale, labels.units)}
          detail={messages.inRange}
        />
      </Tiles>
      <Panel metric="bug_trend" dataset={data?.trend} common={common} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel metric="bugs_by_severity" dataset={data?.by_severity} hint={messages.bugHint} common={common} />
        <Panel metric="bugs_by_status" dataset={data?.by_status} hint={messages.bugHint} common={common} />
        <Panel metric="bugs_by_folder" dataset={data?.by_folder} hint={messages.bugHint} common={common} />
        <Panel metric="bug_resolution_time" dataset={data?.resolution} common={common} />
      </div>
    </div>
  );
}
