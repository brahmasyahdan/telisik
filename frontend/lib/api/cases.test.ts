import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, setAuthToken } from './client';
import { bulkCases, fetchFolderCases, importCasesCsv, updateCase } from './cases';
import { uploadCaseAttachments } from './attachments';
import { createComment } from './comments';

function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('test case api', () => {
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

  it('sends enum filters as array query params', async () => {
    fetchMock.mockResolvedValue(ok({ data: [], meta: {}, links: {} }));
    await fetchFolderCases(4, { q: 'login', priority: ['high', 'critical'], tag_ids: [], per_page: 500 });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/folders/4/cases');
    expect(url.searchParams.getAll('priority[]')).toEqual(['high', 'critical']);
    expect(url.searchParams.get('q')).toBe('login');
    expect(url.searchParams.has('tag_ids[]')).toBe(false);
  });

  it('patches a case with steps and tags', async () => {
    fetchMock.mockResolvedValue(ok({ data: { id: 1 } }));
    await updateCase(1, { title: 'A', steps: [{ action: '<p>x</p>' }], tag_ids: [2] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/cases/1');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ title: 'A', steps: [{ action: '<p>x</p>' }], tag_ids: [2] });
  });

  it('runs bulk actions against the project', async () => {
    fetchMock.mockResolvedValue(ok({ action: 'move', affected: 2 }));
    const res = await bulkCases(3, 'move', [1, 2], 9);
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/projects/3/cases/bulk');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ action: 'move', ids: [1, 2], folder_id: 9 });
    expect(res.affected).toBe(2);
  });

  it('uploads CSV and attachments as multipart form data', async () => {
    fetchMock.mockResolvedValueOnce(ok({ imported: 3 }, 201)).mockResolvedValueOnce(ok({ data: [] }, 201));
    const file = new File(['title\nA'], 'cases.csv', { type: 'text/csv' });

    expect((await importCasesCsv(5, file)).imported).toBe(3);
    const [, csvInit] = fetchMock.mock.calls[0];
    expect(csvInit.body).toBeInstanceOf(FormData);
    expect(csvInit.headers['Content-Type']).toBeUndefined();

    await uploadCaseAttachments(7, [file, file]);
    const form = fetchMock.mock.calls[1][1].body as FormData;
    expect(form.getAll('files[]')).toHaveLength(2);
  });

  it('exposes CSV row errors from a 422 response', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: 'invalid', errors: { file: ['Baris 2: x', 'Baris 3: y'] } }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const error = await importCasesCsv(5, new File([''], 'a.csv')).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.errors.file).toHaveLength(2);
  });

  it('posts comments to the parent resource', async () => {
    fetchMock.mockResolvedValue(ok({ data: { id: 1, body: '<p>hi</p>' } }, 201));
    await createComment('cases', 8, '<p>hi</p>');
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/cases/8/comments');
  });
});
