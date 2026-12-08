'use client';

import { useEffect } from 'react';
import { reloadPageOnChunkError } from '@/utils/chunkReload';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    // Chunk lama sudah tidak ada di server (dev server di-restart / deploy baru): muat ulang sekali.
    if (reloadPageOnChunkError(error)) return;
    // Log the error to an error reporting service
    console.error(error);
  }, [error]);

  return (
    <div>
      <h2>Something went wrong!</h2>
      <button
        onClick={
          // Attempt to recover by trying to re-render the segment
          () => reset()
        }
      >
        Try again
      </button>
    </div>
  );
}
