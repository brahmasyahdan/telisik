/**
 * Tipe respons umum API Telisik (Laravel API Resource).
 */

/** Respons satu resource: `{ data: T }` */
export type ApiResource<T> = {
  data: T;
};

export type PaginationMeta = {
  current_page: number;
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
  path: string;
};

export type PaginationLinks = {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
};

/** Respons daftar berhalaman: `{ data: T[], meta, links }` */
export type Paginated<T> = {
  data: T[];
  meta: PaginationMeta;
  links: PaginationLinks;
};

/** Body error standar Laravel. `errors` hanya ada pada 422. */
export type ApiErrorBody = {
  message: string;
  errors?: Record<string, string[]>;
};
