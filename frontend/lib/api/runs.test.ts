import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthToken } from './client';
import {
  assignRunCases,
  bulkRecordResults,
  fetchDashboard,
  fetchRunCases,
  fetchRuns,
  recordResult,
  syncRunCases,
  updateRun,
  uploadRunCaseAttachments,
} from './runs';

function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('test run api', () => {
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

  it('lists runs with search and status filters', async () => {
    fetchMock.mockResolvedValue(ok({ data: [], meta: {}, links: {} }));
    await fetchRuns(3, { q: 'rilis', status: ['in_progress', 'new'], page: 2 });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/projects/3/runs');
    expect(url.searchParams.getAll('status[]')).toEqual(['in_progress', 'new']);
    expect(url.searchParams.get('page')).toBe('2');
  });

  it('fetches all run cases in one page by default', async () => {
    fetchMock.mockResolvedValue(ok({ data: [], meta: {}, links: {} }));
    await fetchRunCases(7, { status: ['failed'] });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/runs/7/cases');
    expect(url.searchParams.get('per_page')).toBe('5000');
    expect(url.searchParams.getAll('status[]')).toEqual(['failed']);
  });

  it('updates run fields and syncs cases separately', async () => {
    fetchMock.mockResolvedValueOnce(ok({ data: { id: 7 } })).mockResolvedValueOnce(ok({ added: 1, removed: 0 }));
    await updateRun(7, { name: 'R', status: 'done', due_date: null });
    await syncRunCases(7, [1, 2]);
    expect(fetchMock.mock.calls[0][1].method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: 'R', status: 'done', due_date: null });
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/v1/runs/7/cases');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ case_ids: [1, 2] });
  });

  it('records single and bulk results, and assigns', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ data: { id: 1, status: 'failed' } }, 201))
      .mockResolvedValueOnce(ok({ affected: 2 }))
      .mockResolvedValueOnce(ok({ affected: 2 }));

    const result = await recordResult(11, { status: 'failed', duration_seconds: 30, note: '<p>x</p>' });
    expect(result.status).toBe('failed');
    // tanpa meta (bug otomatis nonaktif) -> daftar kosong
    expect(result.auto_bugs).toEqual([]);
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/run-cases/11/results');

    await bulkRecordResults(7, [11, 12], 'passed');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ run_case_ids: [11, 12], status: 'passed' });

    await assignRunCases(7, [11, 12], null);
    expect(fetchMock.mock.calls[2][0]).toBe('http://api.test/api/v1/runs/7/cases/assignee');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ run_case_ids: [11, 12], assignee_id: null });
  });

  it('returns automatically created bugs with the recorded result', async () => {
    const autoBug = { id: 9, number: 4, title: 'Login gagal', test_run_case_id: 11 };
    fetchMock.mockResolvedValueOnce(ok({ data: { id: 1, status: 'failed' }, meta: { auto_bugs: [autoBug] } }, 201));

    const result = await recordResult(11, { status: 'failed' });
    expect(result.id).toBe(1);
    expect(result.auto_bugs).toEqual([autoBug]);
  });

  it('uploads run case evidence as multipart and reads the dashboard', async () => {
    fetchMock.mockResolvedValueOnce(ok({ data: [] }, 201)).mockResolvedValueOnce(ok({ cases: { total: 0 } }));
    await uploadRunCaseAttachments(11, [new File(['x'], 'shot.png', { type: 'image/png' })]);
    expect(fetchMock.mock.calls[0][1].body).toBeInstanceOf(FormData);
    const dashboard = await fetchDashboard(3);
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/v1/projects/3/dashboard');
    expect(dashboard.cases.total).toBe(0);
  });
});
