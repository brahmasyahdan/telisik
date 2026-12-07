'use client';

import { Spinner } from '@heroui/react';

/** Indikator memuat untuk satu halaman/area (dipakai di loading.tsx dan saat data dimuat). */
export default function PageLoading({ className = 'py-24' }: { className?: string }) {
  return (
    <div className={`flex w-full justify-center ${className}`}>
      <Spinner size="lg" />
    </div>
  );
}
