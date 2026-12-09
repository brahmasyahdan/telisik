import { useTranslations } from 'next-intl';
import type { ReportLabels } from './reportFormat';
import { REPORTS_MESSAGE_KEYS } from '@/types/report';
import { REPORT_CHART_TYPES, REPORT_METRICS, REPORT_PERIODS } from '@/types/api';
import { pickMessages, pickRecord } from '@/utils/messages';

const COLUMN_KEYS = [
  'period',
  'passed',
  'failed',
  'blocked',
  'retest',
  'skipped',
  'untested',
  'total',
  'pass_rate',
  'executions',
  'share',
  'status',
  'run',
  'run_status',
  'progress',
  'due_date',
  'estimated_completion',
  'forecast_state',
  'tester',
  'avg_duration',
  'total_duration',
  'severity',
  'bugs',
  'active',
  'resolved',
  'folder',
  'created',
  'avg_hours',
] as const;

const FORECAST_STATES = ['empty', 'not_started', 'completed', 'no_due_date', 'overdue', 'at_risk', 'on_track'] as const;

/** Semua pesan halaman laporan dan report tersimpan. Dipanggil dari server component. */
export function useReportPageMessages() {
  const messages = pickMessages(useTranslations('Reports'), REPORTS_MESSAGE_KEYS);
  const metricMessages = pickRecord(useTranslations('ReportMetric'), REPORT_METRICS);
  const periodMessages = pickRecord(useTranslations('ReportPeriod'), REPORT_PERIODS);
  const chartTypeMessages = pickRecord(useTranslations('ReportChartType'), REPORT_CHART_TYPES);
  const labels: ReportLabels = {
    columns: pickRecord(useTranslations('ReportColumn'), COLUMN_KEYS),
    caseStatus: pickRecord(useTranslations('RunCaseStatus'), [
      'untested',
      'passed',
      'failed',
      'blocked',
      'retest',
      'skipped',
    ] as const),
    runStatus: pickRecord(useTranslations('RunStatus'), [
      'new',
      'in_progress',
      'under_review',
      'rejected',
      'done',
      'closed',
    ] as const),
    severity: pickRecord(useTranslations('BugSeverity'), ['critical', 'major', 'minor', 'trivial'] as const),
    bugStatus: pickRecord(useTranslations('BugStatus'), [
      'open',
      'in_progress',
      'resolved',
      'closed',
      'reopened',
    ] as const),
    forecastState: pickRecord(useTranslations('ForecastState'), FORECAST_STATES),
    units: {
      seconds: messages.unitSeconds,
      minutes: messages.unitMinutes,
      hours: messages.unitHours,
      days: messages.unitDays,
    },
  };

  return { messages, metricMessages, periodMessages, chartTypeMessages, labels };
}

export type ReportPageMessages = ReturnType<typeof useReportPageMessages>;
