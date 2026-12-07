import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPublicBug, fetchPublicBugs, parsePublicQuery, publicQueryString } from './bugs';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('public bug helpers', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test/api/v1');
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('parses only valid query values', () => {
    expect(
      parsePublicQuery({ q: '  login ', status: 'active', severity: 'critical', sort: 'severity', page: '3' })
    ).toEqual({
      q: 'login',
      status: 'active',
      severity: 'critical',
      sort: 'severity',
      page: 3,
    });
    expect(parsePublicQuery({ status: 'deleted', severity: 'x', sort: 'reporter_id', page: '-1', q: '' })).toEqual({
      q: undefined,
      status: undefined,
      severity: undefined,
      sort: undefined,
      page: undefined,
    });
    expect(parsePublicQuery({ status: ['resolved', 'open'], page: '2.5' }).status).toBe('resolved');
  });

  it('builds link query strings', () => {
    expect(publicQueryString({ q: 'a b', status: 'active' }, { page: 2 })).toBe('?q=a+b&status=active&page=2');
    expect(publicQueryString({ page: 4 }, { page: 1 })).toBe('');
  });

  it('fetches anonymously with array filters and maps 404 to null', async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [], meta: {}, links: {} }));
    await fetchPublicBugs('kasir app', { q: '#3', status: 'active', severity: 'major', page: 2 }, 'en');
    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/api/v1/public/projects/kasir%20app/bugs');
    expect(parsed.searchParams.getAll('status[]')).toEqual(['active']);
    expect(parsed.searchParams.getAll('severity[]')).toEqual(['major']);
    expect(parsed.searchParams.get('q')).toBe('#3');
    expect(init.headers).toEqual({ Accept: 'application/json', 'Accept-Language': 'en' });
    expect(init.headers).not.toHaveProperty('Authorization');

    fetchMock.mockResolvedValueOnce(json({ message: 'Not found' }, 404));
    expect(await fetchPublicBug('kasir', 9, 'id')).toBeNull();

    fetchMock.mockResolvedValueOnce(json({ message: 'Too Many Attempts.' }, 429));
    await expect(fetchPublicBug('kasir', 9, 'id')).rejects.toThrow('429');
  });
});
