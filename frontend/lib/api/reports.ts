import { api } from './client';
import { downloadFromApi } from './cases';
import type {
  ApiBugReport,
  ApiExecutionReport,
  ApiReportDataset,
  ApiReportFilters,
  ApiResource,
  ApiRunForecast,
  ApiSavedReport,
  ApiSavedReportInput,
  ApiSavedReportRun,
  ApiTesterReport,
  ReportMetricUid,
} from '@/types/api';

/** Zona waktu browser (IANA), supaya eksekusi dikelompokkan per hari menurut waktu pembaca. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Filter laporan → query string API (tanggal hanya dikirim untuk rentang kustom). */
export function reportQuery(filters: ApiReportFilters) {
  const isCustom = filters.period === 'custom';
  return {
    period: filters.period,
    from: isCustom ? (filters.from ?? undefined) : undefined,
    to: isCustom ? (filters.to ?? undefined) : undefined,
    interval: filters.interval ?? undefined,
    run_ids: filters.run_ids.length ? filters.run_ids : undefined,
    tag_ids: filters.tag_ids.length ? filters.tag_ids : undefined,
    tz: browserTimeZone(),
  };
}

export async function fetchExecutionReport(projectId: number, filters: ApiReportFilters) {
  return api.get<ApiExecutionReport>(`projects/${projectId}/reports/execution`, reportQuery(filters));
}

export async function fetchTesterReport(projectId: number, filters: ApiReportFilters) {
  return api.get<ApiTesterReport>(`projects/${projectId}/reports/testers`, reportQuery(filters));
}

export async function fetchBugReport(projectId: number, filters: ApiReportFilters) {
  return api.get<ApiBugReport>(`projects/${projectId}/reports/bugs`, reportQuery(filters));
}

/** Satu metrik dengan filter tertentu (pratinjau report builder). */
export async function fetchReportDataset(projectId: number, metric: ReportMetricUid, filters: ApiReportFilters) {
  const res = await api.get<ApiResource<ApiReportDataset>>(`projects/${projectId}/reports/dataset`, {
    ...reportQuery(filters),
    metric,
  });
  return res.data;
}

export async function fetchRunForecast(runId: number) {
  const res = await api.get<ApiResource<ApiRunForecast>>(`runs/${runId}/forecast`, { tz: browserTimeZone() });
  return res.data;
}

export async function fetchSavedReports(projectId: number) {
  const res = await api.get<{ data: ApiSavedReport[] }>(`projects/${projectId}/saved-reports`);
  return res.data;
}

export async function createSavedReport(
  projectId: number,
  payload: ApiSavedReportInput & { name: string; metric: ReportMetricUid }
) {
  const res = await api.post<ApiResource<ApiSavedReport>>(`projects/${projectId}/saved-reports`, payload);
  return res.data;
}

export async function updateSavedReport(reportId: number, payload: ApiSavedReportInput) {
  const res = await api.patch<ApiResource<ApiSavedReport>>(`saved-reports/${reportId}`, payload);
  return res.data;
}

export async function deleteSavedReport(reportId: number) {
  await api.delete<undefined>(`saved-reports/${reportId}`);
}

/** Report tersimpan beserta datanya (periode relatif dihitung dari hari ini). */
export async function runSavedReport(reportId: number) {
  return api.get<ApiSavedReportRun>(`saved-reports/${reportId}/run`, { tz: browserTimeZone() });
}

/** Unduh report dalam bahasa UI yang sedang dipakai. */
export async function exportSavedReport(reportId: number, format: 'csv' | 'pdf', locale: string) {
  const tz = browserTimeZone();
  await downloadFromApi(`saved-reports/${reportId}/export`, `report.${format}`, {
    format,
    locale,
    ...(tz ? { tz } : {}),
  });
}
