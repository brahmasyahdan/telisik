'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { NAVIGATION_START_EVENT } from '@/utils/navigationProgress';

/** Tautan internal yang memicu navigasi (bukan tab baru, unduhan, anchor, atau halaman yang sama). */
export function isNavigatingClick(event: MouseEvent, anchor: HTMLAnchorElement, current: URL): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  if ((anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) {
    return false;
  }
  const href = anchor.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return false;
  }
  const next = new URL(anchor.href, current.href);
  return next.origin === current.origin && (next.pathname !== current.pathname || next.search !== current.search);
}

function ProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = useCallback(() => {
    stopTimer();
    if (safety.current) clearTimeout(safety.current);
    // pengaman bila klik ternyata tidak berpindah halaman
    safety.current = setTimeout(() => {
      stopTimer();
      setProgress(null);
    }, 30000);
    setProgress(8);
    // maju cepat lalu melambat, tidak pernah mencapai 100% sebelum halaman berganti
    timer.current = setInterval(() => setProgress((p) => (p === null ? null : p + (92 - p) * 0.08)), 200);
  }, []);

  // halaman baru sudah tampil
  useEffect(() => {
    stopTimer();
    if (safety.current) clearTimeout(safety.current);
    setProgress((p) => (p === null ? null : 100));
    const hide = setTimeout(() => setProgress(null), 250);
    return () => clearTimeout(hide);
  }, [pathname, searchParams]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (anchor && isNavigatingClick(event, anchor, new URL(window.location.href))) {
        start();
      }
    };
    // capture: dijalankan sebelum next/link & react-aria memanggil preventDefault
    document.addEventListener('click', onClick, true);
    window.addEventListener(NAVIGATION_START_EVENT, start);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener(NAVIGATION_START_EVENT, start);
      stopTimer();
    };
  }, [start]);

  if (progress === null) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[9999] h-0.5 pointer-events-none" role="progressbar" aria-hidden>
      <div
        className="h-full bg-primary shadow-[0_0_8px] shadow-primary transition-[width,opacity] duration-200 ease-out"
        style={{ width: `${progress}%`, opacity: progress >= 100 ? 0 : 1 }}
      />
    </div>
  );
}

/** Progress bar tipis di atas layar selama perpindahan halaman. */
export default function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <ProgressBar />
    </Suspense>
  );
}
