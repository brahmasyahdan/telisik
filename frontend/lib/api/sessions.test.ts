import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthToken } from './client';
import {
  changeSessionTimer,
  convertEntryToTestCase,
  fetchSessionEntries,
  fetchSessions,
  uploadSessionEntryAttachments,
} from './sessions';
import { createBugFromSessionEntry, fetchSessionEntryBugDraft } from './bugs';

function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('exploratory session api', () => {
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

  it('lists sessions with status and tester filters', async () => {
    fetchMock.mockResolvedValue(ok({ data: [], meta: {}, links: {} }));
    await fetchSessions(3, { q: 'voucher', status: ['in_progress'], tester_id: 7, page: 2 });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/projects/3/sessions');
    expect(url.searchParams.getAll('status[]')).toEqual(['in_progress']);
    expect(url.searchParams.get('tester_id')).toBe('7');
    expect(url.searchParams.get('q')).toBe('voucher');
  });

  it('polls entries with since only when given', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(ok({ data: [], meta: { server_time: 'x' } })));
    await fetchSessionEntries(5);
    await fetchSessionEntries(5, '2026-12-08T10:00:00.000+07:00');
    expect(new URL(fetchMock.mock.calls[0][0]).search).toBe('');
    const polled = new URL(fetchMock.mock.calls[1][0]);
    expect(polled.pathname).toBe('/api/v1/sessions/5/entries');
    expect(polled.searchParams.get('since')).toBe('2026-12-08T10:00:00.000+07:00');
  });

  it('changes the timer and converts findings', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(ok({ data: { id: 1 } })));
    await changeSessionTimer(5, 'pause');
    await convertEntryToTestCase(9, { folder_id: 2, title: null, priority: 'high' });
    await fetchSessionEntryBugDraft(9);
    await createBugFromSessionEntry(9, { severity: 'critical', copy_attachments: false });

    const calls = fetchMock.mock.calls.map(([url, init]) => [new URL(url).pathname, init?.method ?? 'GET']);
    expect(calls).toEqual([
      ['/api/v1/sessions/5/pause', 'POST'],
      ['/api/v1/session-entries/9/test-case', 'POST'],
      ['/api/v1/session-entries/9/bugs/draft', 'GET'],
      ['/api/v1/session-entries/9/bugs', 'POST'],
    ]);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ folder_id: 2, title: null, priority: 'high' });
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ severity: 'critical', copy_attachments: false });
  });

  it('uploads entry attachments as multipart files[]', async () => {
    fetchMock.mockResolvedValue(ok({ data: [] }, 201));
    await uploadSessionEntryAttachments(4, [new File(['x'], 'shot.png', { type: 'image/png' })]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url).pathname).toBe('/api/v1/session-entries/4/attachments');
    expect((init.body as FormData).getAll('files[]')).toHaveLength(1);
  });
});
