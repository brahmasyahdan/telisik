import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthToken } from './client';
import { createBugFromRunCase, fetchBugs, fetchRunCaseBugDraft, updateBug, uploadBugAttachments } from './bugs';

function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('bug api', () => {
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

  it('lists bugs with filters, sort and boolean flags', async () => {
    fetchMock.mockResolvedValue(ok({ data: [], meta: {}, links: {} }));
    await fetchBugs(4, {
      q: '#12',
      status: ['active'],
      severity: ['critical', 'major'],
      assignee_id: 0,
      is_public: false,
      sort: '-updated_at',
    });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/projects/4/bugs');
    expect(url.searchParams.get('q')).toBe('#12');
    expect(url.searchParams.getAll('status[]')).toEqual(['active']);
    expect(url.searchParams.getAll('severity[]')).toEqual(['critical', 'major']);
    expect(url.searchParams.get('assignee_id')).toBe('0');
    expect(url.searchParams.get('is_public')).toBe('0');
    expect(url.searchParams.get('sort')).toBe('-updated_at');
  });

  it('patches only the given fields', async () => {
    fetchMock.mockResolvedValue(ok({ data: { id: 7 } }));
    await updateBug(7, { status: 'resolved' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/bugs/7');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ status: 'resolved' });
  });

  it('drafts and creates bugs from a run case', async () => {
    fetchMock.mockResolvedValueOnce(ok({ data: { title: 'Login', attachments_count: 1 } }));
    const draft = await fetchRunCaseBugDraft(15);
    expect(draft.title).toBe('Login');
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/run-cases/15/bugs/draft');

    fetchMock.mockResolvedValueOnce(ok({ data: { id: 3, number: 1 } }, 201));
    await createBugFromRunCase(15, { title: 'Login', copy_attachments: false });
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('http://api.test/api/v1/run-cases/15/bugs');
    expect(JSON.parse(init.body)).toEqual({ title: 'Login', copy_attachments: false });
  });

  it('uploads bug attachments as multipart', async () => {
    fetchMock.mockResolvedValue(ok({ data: [] }, 201));
    await uploadBugAttachments(2, [new File(['x'], 'log.txt')]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/bugs/2/attachments');
    expect((init.body as FormData).getAll('files[]')).toHaveLength(1);
  });
});
