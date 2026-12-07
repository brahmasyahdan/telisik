import type { ApiErrorBody } from '@/types/api';

/**
 * API client terpusat Telisik.
 *
 * - Base URL dari NEXT_PUBLIC_API_URL (mis. http://localhost:8000/api/v1)
 * - Menyisipkan token Sanctum (Bearer) secara otomatis
 * - Error HTTP menjadi ApiError (status, message, errors validasi)
 * - 401 memicu handler global (logout + redirect ke halaman login)
 */

const DEFAULT_API_URL = 'http://localhost:8000/api/v1';

export function apiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let currentLocale: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token || null;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setApiLocale(locale: string | null) {
  currentLocale = locale;
}

/** Dipanggil saat API membalas 401 (token hilang/kedaluwarsa/dicabut). */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errors: Record<string, string[]>;
  readonly body: ApiErrorBody | null;

  constructor(status: number, body: ApiErrorBody | null, fallbackMessage: string) {
    super(body?.message || fallbackMessage);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.errors = body?.errors ?? {};
  }

  get isValidation() {
    return this.status === 422;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isForbidden() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }

  /** Pesan validasi pertama untuk sebuah field. */
  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0];
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

type Query = Record<string, string | number | boolean | null | undefined | (string | number)[]>;

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  /** Objek di-serialize ke JSON; FormData dikirim apa adanya (multipart). */
  body?: unknown;
  signal?: AbortSignal;
  /** Lewati token (untuk endpoint publik). */
  anonymous?: boolean;
  /** Kembalikan Response mentah (untuk unduhan file). */
  raw?: boolean;
  headers?: Record<string, string>;
};

export function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${apiBaseUrl()}/${path.replace(/^\/+/, '')}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        value.forEach((v) => url.searchParams.append(`${key}[]`, String(v)));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function parseErrorBody(response: Response): Promise<ApiErrorBody | null> {
  try {
    const json = await response.json();
    if (json && typeof json === 'object' && 'message' in json) {
      return json as ApiErrorBody;
    }
  } catch {
    // body bukan JSON
  }
  return null;
}

/**
 * GET identik yang sedang berjalan (URL + token + bahasa sama) dipakai bersama: komponen yang
 * memuat data yang sama bersamaan (mis. layout dan halaman, atau efek ganda React StrictMode)
 * hanya memicu satu request. Tidak ada cache setelah request selesai.
 */
const inflightGets = new Map<string, Promise<unknown>>();

function cloneResult<T>(value: T): T {
  return value === undefined || value === null || typeof value !== 'object' ? value : structuredClone(value);
}

export async function request(path: string, options: RequestOptions & { raw: true }): Promise<Response>;
export async function request<T>(path: string, options?: RequestOptions): Promise<T>;
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T | Response> {
  const { method = 'GET', signal, raw = false } = options;
  if (method !== 'GET' || raw || signal || options.headers) {
    return performRequest<T>(path, options);
  }

  const key = [buildUrl(path, options.query), options.anonymous ? '' : authToken, currentLocale].join('|');
  const existing = inflightGets.get(key) as Promise<T> | undefined;
  if (existing) {
    // salinan agar pemanggil tidak saling mengubah objek yang sama
    return existing.then(cloneResult);
  }

  const promise = performRequest<T>(path, options).finally(() => inflightGets.delete(key));
  inflightGets.set(key, promise);
  return promise;
}

async function performRequest<T>(path: string, options: RequestOptions): Promise<T | Response> {
  const { method = 'GET', query, body, signal, anonymous = false, raw = false } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (currentLocale) {
    headers['Accept-Language'] = currentLocale;
  }

  if (!anonymous && authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), { method, headers, body: payload, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, null, 'Tidak dapat terhubung ke server.');
  }

  if (!response.ok) {
    const errorBody = await parseErrorBody(response);
    if (response.status === 401 && !anonymous && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(response.status, errorBody, `HTTP ${response.status}`);
  }

  if (raw) return response;

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    return (await response.text()) as T;
  }

  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, query?: Query, options?: Omit<RequestOptions, 'method' | 'query'>) =>
    request<T>(path, { ...options, method: 'GET', query }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method'>) =>
    request<T>(path, { ...options, method: 'DELETE' }),
};
