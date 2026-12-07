import { buildUrl } from '@/lib/api/client';
import type {
  ApiPublicBug,
  ApiPublicProject,
  ApiResource,
  BugSeverityUid,
  BugStatusUid,
  Paginated,
  PublicBugQuery,
  PublicBugSort,
} from '@/types/api';

/**
 * Akses API halaman bug publik dari server component (tanpa token). Respons di-cache Next.js
 * selama 60 detik; API sendiri juga meng-cache dan membatasi laju request.
 */

const REVALIDATE_SECONDS = 60;

const STATUSES: (BugStatusUid | 'active')[] = ['active', 'open', 'in_progress', 'resolved', 'closed', 'reopened'];
const SEVERITIES: BugSeverityUid[] = ['critical', 'major', 'minor', 'trivial'];
export const PUBLIC_SORTS: PublicBugSort[] = ['-created_at', '-updated_at', 'severity', '-number'];

class PublicApiError extends Error {
  constructor(readonly status: number) {
    super(`Public API error ${status}`);
  }
}

async function get<T>(path: string, locale: string, query?: Record<string, string | number | string[] | undefined>) {
  const response = await fetch(buildUrl(path, query), {
    headers: { Accept: 'application/json', 'Accept-Language': locale },
    next: { revalidate: REVALIDATE_SECONDS },
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new PublicApiError(response.status);
  }
  return (await response.json()) as T;
}

/** null = project tidak ada atau halaman publiknya tidak aktif. */
export async function fetchPublicProject(slug: string, locale: string) {
  const res = await get<ApiResource<ApiPublicProject>>(`public/projects/${encodeURIComponent(slug)}`, locale);
  return res?.data ?? null;
}

export async function fetchPublicBugs(slug: string, query: PublicBugQuery, locale: string) {
  return get<Paginated<ApiPublicBug>>(`public/projects/${encodeURIComponent(slug)}/bugs`, locale, {
    q: query.q,
    status: query.status ? [query.status] : undefined,
    severity: query.severity ? [query.severity] : undefined,
    sort: query.sort,
    page: query.page,
  });
}

export async function fetchPublicBug(slug: string, number: number, locale: string) {
  const res = await get<ApiResource<ApiPublicBug>>(
    `public/projects/${encodeURIComponent(slug)}/bugs/${number}`,
    locale
  );
  return res?.data ?? null;
}

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** Ubah query string halaman (?q=&status=&severity=&sort=&page=) menjadi query yang valid. */
export function parsePublicQuery(searchParams: SearchParams): PublicBugQuery {
  const q = first(searchParams.q)?.trim().slice(0, 100);
  const status = first(searchParams.status) as PublicBugQuery['status'];
  const severity = first(searchParams.severity) as BugSeverityUid;
  const sort = first(searchParams.sort) as PublicBugSort;
  const page = Number(first(searchParams.page));
  return {
    q: q || undefined,
    status: status && STATUSES.includes(status) ? status : undefined,
    severity: severity && SEVERITIES.includes(severity) ? severity : undefined,
    sort: sort && PUBLIC_SORTS.includes(sort) ? sort : undefined,
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 10000) : undefined,
  };
}

/** Query string untuk tautan (filter dipertahankan, `page` 1 dihilangkan). */
export function publicQueryString(query: PublicBugQuery, overrides: Partial<PublicBugQuery> = {}) {
  const merged = { ...query, ...overrides };
  const params = new URLSearchParams();
  (['q', 'status', 'severity', 'sort'] as const).forEach((key) => {
    const value = merged[key];
    if (value) params.set(key, String(value));
  });
  if (merged.page && merged.page > 1) params.set('page', String(merged.page));
  const text = params.toString();
  return text ? `?${text}` : '';
}
