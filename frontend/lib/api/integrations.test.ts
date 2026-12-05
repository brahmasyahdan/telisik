import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthToken } from './client';
import {
  fetchBugExternalLinks,
  pushBugToJira,
  retryExternalLink,
  saveJiraConnection,
  searchJiraIssues,
  testJiraConnection,
} from './integrations';

function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('integration api', () => {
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

  it('saves and tests jira settings', async () => {
    fetchMock.mockResolvedValueOnce(ok({ data: { id: 1 } }));
    const saved = await saveJiraConnection(3, { is_enabled: true, project_key: 'TEL' });
    expect(saved).toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/projects/3/integrations/jira');
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ is_enabled: true, project_key: 'TEL' });

    fetchMock.mockResolvedValueOnce(ok({ ok: false, message: 'Autentikasi gagal' }));
    const result = await testJiraConnection(3, {});
    expect(result).toEqual({ ok: false, message: 'Autentikasi gagal' });
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/v1/projects/3/integrations/jira/test');
  });

  it('searches issues with an abort signal', async () => {
    fetchMock.mockResolvedValue(ok({ data: [{ key: 'TEL-1' }] }));
    const controller = new AbortController();
    const issues = await searchJiraIssues(3, 'login', controller.signal);
    expect(issues).toEqual([{ key: 'TEL-1' }]);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/projects/3/integrations/jira/issues');
    expect(url.searchParams.get('q')).toBe('login');
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it('pushes bugs and manages links', async () => {
    fetchMock.mockResolvedValueOnce(ok({ data: { id: 9, sync_state: 'pending' } }, 202));
    const link = await pushBugToJira(5, { mode: 'comment', issue_key: 'TEL-2', include_attachments: false });
    expect(link).toEqual({ id: 9, sync_state: 'pending' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/bugs/5/jira');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      mode: 'comment',
      issue_key: 'TEL-2',
      include_attachments: false,
    });

    fetchMock.mockResolvedValueOnce(
      ok({ data: [], meta: { tracker: { provider: 'jira', enabled: true, project_key: 'TEL' } } })
    );
    const res = await fetchBugExternalLinks(5);
    expect(res.meta.tracker.enabled).toBe(true);

    fetchMock.mockResolvedValueOnce(ok({ data: { id: 9 } }, 202));
    await retryExternalLink(9);
    expect(fetchMock.mock.calls[2][0]).toBe('http://api.test/api/v1/external-links/9/retry');
    expect(fetchMock.mock.calls[2][1].method).toBe('POST');
  });
});
