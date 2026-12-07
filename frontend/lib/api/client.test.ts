import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, buildUrl, onUnauthorized, setAuthToken } from './client';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test/api/v1');
    vi.stubGlobal('fetch', fetchMock);
    setAuthToken(null);
    onUnauthorized(null);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('builds URLs with query strings and array params', () => {
    expect(buildUrl('/projects', { q: 'login', tags: [1, 2], empty: '', none: undefined })).toBe(
      'http://api.test/api/v1/projects?q=login&tags%5B%5D=1&tags%5B%5D=2'
    );
  });

  it('sends bearer token and JSON body', async () => {
    setAuthToken('secret');
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { id: 1 } }));

    const res = await api.post<{ data: { id: number } }>('projects', { name: 'A' });

    expect(res.data.id).toBe(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer secret');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"name":"A"}');
  });

  it('does not send token for anonymous requests', async () => {
    setAuthToken('secret');
    fetchMock.mockResolvedValue(jsonResponse(200, { data: {} }));

    await api.get('health', undefined, { anonymous: true });

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api.delete('me/avatar')).resolves.toBeUndefined();
  });

  it('throws ApiError with validation errors on 422', async () => {
    fetchMock.mockResolvedValue(jsonResponse(422, { message: 'Invalid', errors: { email: ['Email wajib diisi.'] } }));

    const error = (await api.post('auth/login', {}).catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.isValidation).toBe(true);
    expect(error.fieldError('email')).toBe('Email wajib diisi.');
  });

  it('calls the unauthorized handler on 401', async () => {
    const handler = vi.fn();
    onUnauthorized(handler);
    setAuthToken('expired');
    fetchMock.mockResolvedValue(jsonResponse(401, { message: 'Unauthenticated.' }));

    await expect(api.get('auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledOnce();
  });

  it('wraps network failures', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = (await api.get('health').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
  });

  it('shares identical in-flight GET requests and returns independent copies', async () => {
    setAuthToken('secret');
    fetchMock.mockImplementation(async () => jsonResponse(200, { data: { id: 1, tags: ['a'] } }));
    const [first, second] = await Promise.all([
      api.get<{ data: { id: number; tags: string[] } }>('projects/1'),
      api.get<{ data: { id: number; tags: string[] } }>('projects/1'),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);

    // selesai = tidak di-cache; query/token berbeda = request terpisah
    await api.get('projects/1');
    await Promise.all([api.get('projects/1', { page: 2 }), api.get('projects/1', { page: 3 })]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('never shares POST requests', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(200, { ok: true }));
    await Promise.all([api.post('runs/1/results', { a: 1 }), api.post('runs/1/results', { a: 1 })]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
