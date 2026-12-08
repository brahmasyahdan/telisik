'use client';
import { useEffect } from 'react';
import { reloadPageOnChunkError } from '@/utils/chunkReload';

/**
 * Menangkap ChunkLoadError dari import dinamis yang tidak ditangani (mis. animasi HeroUI yang dimuat
 * lazy oleh framer-motion tanpa `catch`) lalu memuat ulang halaman sekali. Lihat utils/chunkReload.ts.
 */
export default function ChunkErrorRecovery() {
  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      if (reloadPageOnChunkError(event.reason)) event.preventDefault();
    };
    const onError = (event: ErrorEvent) => {
      if (reloadPageOnChunkError(event.error ?? event.message)) event.preventDefault();
    };
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('error', onError);
    return () => {
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('error', onError);
    };
  }, []);

  return null;
}
