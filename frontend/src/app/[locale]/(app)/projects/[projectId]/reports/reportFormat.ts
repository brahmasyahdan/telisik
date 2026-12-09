import type {
  ApiReportFilters,
  ApiReportValue,
  ReportCategoryType,
  ReportColumnType,
  ReportSeriesType,
} from '@/types/api';

/** Label yang dibutuhkan untuk menampilkan nilai laporan. */
export type ReportLabels = {
  columns: Record<string, string>;
  caseStatus: Record<string, string>;
  runStatus: Record<string, string>;
  severity: Record<string, string>;
  bugStatus: Record<string, string>;
  forecastState: Record<string, string>;
  units: { seconds: string; minutes: string; hours: string; days: string };
};

export const DEFAULT_FILTERS: ApiReportFilters = {
  period: '30d',
  from: null,
  to: null,
  interval: null,
  run_ids: [],
  tag_ids: [],
};

function intlLocale(locale: string) {
  return locale === 'id' ? 'id-ID' : 'en-US';
}

export function formatNumber(value: number, locale: string, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits }).format(value);
}

export function formatPercent(value: number | null, locale: string): string {
  return value === null ? '–' : `${formatNumber(value, locale, 1)}%`;
}

/** 45 → "45 dtk", 200 → "3 mnt 20 dtk", 4000 → "1 jam 6 mnt". */
export function formatDuration(seconds: number | null, units: ReportLabels['units']): string {
  if (seconds === null) return '–';
  if (seconds < 60) return `${seconds} ${units.seconds}`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${units.minutes} ${seconds % 60} ${units.seconds}`;
  return `${Math.floor(minutes / 60)} ${units.hours} ${minutes % 60} ${units.minutes}`;
}

/** Jam sampai resolved: di bawah 48 jam dalam jam, selebihnya dalam hari. */
export function formatHours(hours: number | null, locale: string, units: ReportLabels['units']): string {
  if (hours === null) return '–';
  return hours >= 48
    ? `${formatNumber(hours / 24, locale, 1)} ${units.days}`
    : `${formatNumber(hours, locale, 1)} ${units.hours}`;
}

/** Tanggal API (Y-m-d) tanpa pergeseran zona waktu. */
export function formatDate(value: string, locale: string, withYear = true): string {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function categoryLabel(type: ReportCategoryType, value: string, labels: ReportLabels, locale: string): string {
  switch (type) {
    case 'case_status':
      return labels.caseStatus[value] ?? value;
    case 'severity':
      return labels.severity[value] ?? value;
    case 'bug_status':
      return labels.bugStatus[value] ?? value;
    case 'date':
      return formatDate(value, locale, false);
    default:
      return value;
  }
}

export function seriesLabel(type: ReportSeriesType, key: string, labels: ReportLabels): string {
  return (type === 'case_status' ? labels.caseStatus[key] : undefined) ?? labels.columns[key] ?? key;
}

export function cellText(type: ReportColumnType, value: ApiReportValue, labels: ReportLabels, locale: string): string {
  if (value === null || value === '') return '–';
  switch (type) {
    case 'case_status':
      return labels.caseStatus[String(value)] ?? String(value);
    case 'run_status':
      return labels.runStatus[String(value)] ?? String(value);
    case 'severity':
      return labels.severity[String(value)] ?? String(value);
    case 'bug_status':
      return labels.bugStatus[String(value)] ?? String(value);
    case 'forecast_state':
      return labels.forecastState[String(value)] ?? String(value);
    case 'date':
      return formatDate(String(value), locale);
    case 'percent':
      return formatPercent(Number(value), locale);
    case 'duration':
      return formatDuration(Number(value), labels.units);
    case 'hours':
      return formatHours(Number(value), locale, labels.units);
    case 'number':
      return formatNumber(Number(value), locale);
    default:
      return String(value);
  }
}

export function isNumericColumn(type: ReportColumnType): boolean {
  return ['number', 'percent', 'duration', 'hours'].includes(type);
}

/** Metrik yang serinya bagian dari satu keseluruhan (bar/area ditumpuk). */
export function isStackedMetric(metric: string): boolean {
  return ['execution_trend', 'run_progress', 'tester_activity', 'bugs_by_folder'].includes(metric);
}

/** Apakah semua nilai seri kosong/nol (tampilkan pesan "tidak ada data"). */
export function isEmptyDataset(series: { data: (number | null)[] }[]): boolean {
  return series.every((s) => s.data.every((v) => v === null || v === 0));
}

/** Filter custom yang belum lengkap belum dikirim ke API. */
export function isFilterComplete(filters: ApiReportFilters): boolean {
  return filters.period !== 'custom' || (!!filters.from && !!filters.to && filters.from <= filters.to);
}
