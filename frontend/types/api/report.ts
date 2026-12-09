import type { ApiUser } from './user';

export const REPORT_METRICS = [
  'execution_trend',
  'pass_rate_trend',
  'status_distribution',
  'run_progress',
  'tester_activity',
  'bugs_by_severity',
  'bugs_by_status',
  'bugs_by_folder',
  'bug_trend',
  'bug_resolution_time',
] as const;
export type ReportMetricUid = (typeof REPORT_METRICS)[number];

export const REPORT_CHART_TYPES = ['bar', 'horizontal_bar', 'line', 'area', 'table'] as const;
export type ReportChartTypeUid = (typeof REPORT_CHART_TYPES)[number];

/** Tipe chart per metrik (yang pertama = bawaan); sama dengan ReportMetric::chartTypes() di backend. */
export const METRIC_CHART_TYPES: Record<ReportMetricUid, ReportChartTypeUid[]> = {
  execution_trend: ['bar', 'line', 'area', 'table'],
  bug_trend: ['bar', 'line', 'area', 'table'],
  pass_rate_trend: ['line', 'area', 'bar', 'table'],
  status_distribution: ['horizontal_bar', 'bar', 'table'],
  run_progress: ['horizontal_bar', 'bar', 'table'],
  tester_activity: ['horizontal_bar', 'bar', 'table'],
  bugs_by_folder: ['horizontal_bar', 'bar', 'table'],
  bugs_by_severity: ['bar', 'horizontal_bar', 'table'],
  bugs_by_status: ['bar', 'horizontal_bar', 'table'],
  bug_resolution_time: ['bar', 'horizontal_bar', 'table'],
};

export const REPORT_PERIODS = ['7d', '30d', '90d', '365d', 'all', 'custom'] as const;
export type ReportPeriodUid = (typeof REPORT_PERIODS)[number];
export type ReportInterval = 'day' | 'week';

export type ApiReportFilters = {
  period: ReportPeriodUid;
  from: string | null;
  to: string | null;
  /** null = otomatis (harian sampai 45 hari, lalu mingguan). */
  interval: ReportInterval | null;
  run_ids: number[];
  tag_ids: number[];
};

export type ApiReportRange = { from: string; to: string; interval: ReportInterval; timezone: string };

export type ReportColumnType =
  | 'text'
  | 'date'
  | 'number'
  | 'percent'
  | 'duration'
  | 'hours'
  | 'case_status'
  | 'run_status'
  | 'severity'
  | 'bug_status'
  | 'forecast_state';

/** Jenis label kategori (sumbu) dan seri. */
export type ReportCategoryType = 'date' | 'text' | 'case_status' | 'severity' | 'bug_status';
export type ReportSeriesType = 'case_status' | 'measure';

export type ApiReportValue = string | number | null;

export type ApiReportDataset = {
  metric: ReportMetricUid;
  range: ApiReportRange;
  category_type: ReportCategoryType;
  categories: string[];
  series: { key: string; data: (number | null)[] }[];
  series_type: ReportSeriesType;
  columns: { key: string; type: ReportColumnType }[];
  rows: Record<string, ApiReportValue>[];
};

export type ApiExecutionSummary = {
  executions: number;
  passed: number;
  failed: number;
  pass_rate: number | null;
  avg_duration_seconds: number | null;
  testers: number;
  run_cases: number;
  runs: number;
};

export type ApiBugReportSummary = {
  created: number;
  resolved: number;
  active: number;
  active_critical: number;
  avg_resolution_hours: number | null;
};

export type ApiExecutionReport = {
  range: ApiReportRange;
  summary: ApiExecutionSummary;
  trend: ApiReportDataset;
  pass_rate: ApiReportDataset;
  distribution: ApiReportDataset;
  runs: ApiReportDataset;
};

export type ApiTesterReport = {
  range: ApiReportRange;
  summary: ApiExecutionSummary;
  testers: ApiReportDataset;
};

export type ApiBugReport = {
  range: ApiReportRange;
  summary: ApiBugReportSummary;
  by_severity: ApiReportDataset;
  by_status: ApiReportDataset;
  by_folder: ApiReportDataset;
  trend: ApiReportDataset;
  resolution: ApiReportDataset;
};

export type ForecastStateUid =
  | 'empty'
  | 'not_started'
  | 'completed'
  | 'no_due_date'
  | 'overdue'
  | 'at_risk'
  | 'on_track';

export type ApiRunForecast = {
  total: number;
  executed: number;
  remaining: number;
  progress: number | null;
  pass_rate: number | null;
  velocity_per_day: number | null;
  started_on: string | null;
  last_executed_on: string | null;
  due_date: string | null;
  estimated_completion_date: string | null;
  state: ForecastStateUid;
};

export type ApiSavedReport = {
  id: number;
  project_id: number;
  name: string;
  description: string | null;
  metric: ReportMetricUid;
  chart_type: ReportChartTypeUid;
  filters: ApiReportFilters;
  is_shared: boolean;
  owner: ApiUser | null;
  can_edit: boolean;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiSavedReportInput = {
  name?: string;
  description?: string | null;
  metric?: ReportMetricUid;
  chart_type?: ReportChartTypeUid;
  filters?: ApiReportFilters;
  is_shared?: boolean;
};

export type ApiSavedReportRun = { report: ApiSavedReport; data: ApiReportDataset };
