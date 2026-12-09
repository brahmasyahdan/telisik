import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthToken } from './client';
import { createSavedReport, fetchExecutionReport, fetchReportDataset, reportQuery } from './reports';
import type { ApiReportFilters } from '@/types/api';

function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const filters: ApiReportFilters = { period: '30d', from: null, to: null, interval: null, run_ids: [], tag_ids: [] };

describe('report api', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test/api/v1');
    vi.stubGlobal('fetch', fetchMock);
    setAuthToken('t');
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends dates only for a custom range and always the browser time zone', () => {
    const query = reportQuery({ ...filters, from: '2026-12-01', to: '2026-12-05', run_ids: [2] });
    expect(query).toMatchObject({ period: '30d', from: undefined, to: undefined, run_ids: [2], tag_ids: undefined });
    expect(query.tz).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(reportQuery({ ...filters, period: 'custom', from: '2026-12-01', to: '2026-12-05' })).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-05',
    });
  });

  it('requests the execution report with run and tag filters as arrays', async () => {
    fetchMock.mockResolvedValue(ok({ summary: {} }));
    await fetchExecutionReport(4, { ...filters, interval: 'week', run_ids: [1, 2], tag_ids: [9] });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/projects/4/reports/execution');
    expect(url.searchParams.get('interval')).toBe('week');
    expect(url.searchParams.getAll('run_ids[]')).toEqual(['1', '2']);
    expect(url.searchParams.getAll('tag_ids[]')).toEqual(['9']);
    expect(url.searchParams.has('from')).toBe(false);
  });

  it('previews a metric and saves a report', async () => {
    fetchMock.mockResolvedValueOnce(ok({ data: { metric: 'bug_trend' } }));
    expect(await fetchReportDataset(4, 'bug_trend', filters)).toEqual({ metric: 'bug_trend' });
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('metric')).toBe('bug_trend');

    fetchMock.mockResolvedValueOnce(ok({ data: { id: 7 } }, 201));
    await createSavedReport(4, { name: 'Mingguan', metric: 'bug_trend', filters, is_shared: true });
    const [url, init] = fetchMock.mock.calls[1];
    expect(new URL(url).pathname).toBe('/api/v1/projects/4/saved-reports');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toMatchObject({ name: 'Mingguan', metric: 'bug_trend', is_shared: true });
  });
});
