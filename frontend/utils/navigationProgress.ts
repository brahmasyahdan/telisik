/** Sinyal mulai navigasi untuk progress bar (dipakai oleh useRouter & klik tautan). */
export const NAVIGATION_START_EVENT = 'telisik:navigation-start';

const LOCALE_PREFIX = /^\/(id|en)(?=\/|$)/;

/** Path + query tanpa prefix locale, untuk membandingkan tujuan dengan halaman sekarang. */
export function normalizeTarget(href: string, base: string): string {
  const url = new URL(href, base);
  const path = url.pathname.replace(LOCALE_PREFIX, '') || '/';
  return `${path}${url.search}`;
}

/** Nyalakan progress bar bila tujuan berbeda dari halaman sekarang. */
export function startNavigationProgress(href?: string) {
  if (typeof window === 'undefined') return;
  if (typeof href === 'string') {
    const base = window.location.href;
    if (normalizeTarget(href, base) === normalizeTarget(window.location.pathname + window.location.search, base)) {
      return;
    }
  }
  window.dispatchEvent(new Event(NAVIGATION_START_EVENT));
}
