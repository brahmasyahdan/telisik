'use client';
import { useState, type ReactNode } from 'react';
import { Card, CardBody, CardHeader, Skeleton, Tab, Tabs } from '@heroui/react';
import ReportChart from './ReportChart';
import ReportTable from './ReportTable';
import { isEmptyDataset, type ReportLabels } from './reportFormat';
import type { ChartKind } from './chartConfig';
import type { ApiReportDataset, ReportChartTypeUid } from '@/types/api';
import type { ReportsMessages } from '@/types/report';

type Props = {
  title: string;
  hint?: string;
  dataset: ApiReportDataset | null;
  chartType: ReportChartTypeUid;
  isLoading: boolean;
  labels: ReportLabels;
  locale: string;
  projectId: string;
  messages: ReportsMessages;
  /** Tampilkan chart dan tabel bersamaan (halaman report tersimpan). */
  showBoth?: boolean;
  actions?: ReactNode;
};

/** Kartu laporan: judul, chart atau tabel (bisa ditukar), dan keadaan kosong/memuat. */
export default function ReportPanel({
  title,
  hint,
  dataset,
  chartType,
  isLoading,
  labels,
  locale,
  projectId,
  messages,
  showBoth = false,
  actions,
}: Props) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const hasChart = chartType !== 'table';
  const isEmpty = !dataset || dataset.rows.length === 0 || isEmptyDataset(dataset.series);
  const chart = dataset && hasChart && (
    <ReportChart
      dataset={dataset}
      kind={chartType as ChartKind}
      labels={labels}
      locale={locale}
      title={title}
      messages={{ noData: messages.noData, weekOf: messages.weekOf }}
    />
  );
  const table = dataset && (
    <ReportTable
      dataset={dataset}
      labels={labels}
      locale={locale}
      projectId={projectId}
      title={title}
      emptyText={messages.noData}
    />
  );

  return (
    <Card shadow="none" className="border-1 border-divider" as="section" aria-label={title}>
      <CardHeader className="flex flex-wrap items-start justify-between gap-2 pb-0">
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          {hint && <p className="text-xs text-default-500">{hint}</p>}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {hasChart && !showBoth && !isEmpty && (
            <Tabs
              size="sm"
              aria-label={messages.view}
              selectedKey={view}
              onSelectionChange={(key) => setView(key as 'chart' | 'table')}
            >
              <Tab key="chart" title={messages.chart} />
              <Tab key="table" title={messages.table} />
            </Tabs>
          )}
        </div>
      </CardHeader>
      <CardBody>
        {isLoading && !dataset ? (
          <Skeleton className="h-48 w-full rounded-medium" />
        ) : isEmpty ? (
          <p className="py-10 text-center text-sm text-default-500">{messages.noData}</p>
        ) : showBoth ? (
          <div className="space-y-4">
            {chart}
            {table}
          </div>
        ) : view === 'chart' && hasChart ? (
          chart
        ) : (
          table
        )}
      </CardBody>
    </Card>
  );
}
