'use client';
import type { Key, ReactNode } from 'react';
import { Card, CardBody, Checkbox, Spinner } from '@heroui/react';

export type CardColumn = { uid: string; name: string };

type Props<T> = {
  items: T[];
  getKey: (item: T) => Key;
  columns: CardColumn[];
  /** Isi sel yang sama dengan tabel desktop. */
  renderCell: (item: T, columnKey: string) => ReactNode;
  /** Kolom yang menjadi judul kartu. */
  titleKey: string;
  /** Kolom kecil di depan judul (mis. ID, avatar). */
  leadKeys?: string[];
  /** Kolom aksi, ditampilkan di bagian bawah kartu. */
  actionsKey?: string;
  /** Kolom yang tidak ditampilkan di kartu. */
  hiddenKeys?: string[];
  ariaLabel: string;
  isLoading?: boolean;
  emptyContent: ReactNode;
  selection?: {
    isSelected: (item: T) => boolean;
    onToggle: (item: T, selected: boolean) => void;
    label: (item: T) => string;
  };
};

/**
 * Tampilan kartu untuk tabel di layar kecil (< md). Tabel aslinya dibungkus `hidden md:block`.
 */
export default function MobileCardList<T>({
  items,
  getKey,
  columns,
  renderCell,
  titleKey,
  leadKeys = [],
  actionsKey,
  hiddenKeys = [],
  ariaLabel,
  isLoading = false,
  emptyContent,
  selection,
}: Props<T>) {
  const skipped = new Set([titleKey, ...leadKeys, ...hiddenKeys, ...(actionsKey ? [actionsKey] : [])]);
  const details = columns.filter((column) => !skipped.has(column.uid));

  if (isLoading) {
    return (
      <div className="md:hidden flex justify-center py-8">
        <Spinner />
      </div>
    );
  }
  if (items.length === 0) {
    return <div className="md:hidden py-8 text-center text-sm text-default-500">{emptyContent}</div>;
  }

  return (
    <ul className="md:hidden space-y-2" aria-label={ariaLabel}>
      {items.map((item) => (
        <li key={getKey(item)}>
          <Card shadow="none" className="border-1 border-divider">
            <CardBody className="gap-2 p-3">
              <div className="flex items-start gap-2 min-w-0">
                {selection && (
                  <Checkbox
                    size="sm"
                    aria-label={selection.label(item)}
                    isSelected={selection.isSelected(item)}
                    onValueChange={(selected) => selection.onToggle(item, selected)}
                  />
                )}
                {leadKeys.map((key) => (
                  <div key={key} className="shrink-0 text-sm text-default-500">
                    {renderCell(item, key)}
                  </div>
                ))}
                <div className="min-w-0 flex-1 break-words font-medium">{renderCell(item, titleKey)}</div>
              </div>
              {details.length > 0 && (
                <dl className="grid grid-cols-[auto,1fr] items-center gap-x-3 gap-y-1 text-sm">
                  {details.map((column) => (
                    <div key={column.uid} className="contents">
                      <dt className="text-default-500">{column.name}</dt>
                      <dd className="min-w-0 break-words">{renderCell(item, column.uid)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {actionsKey && <div className="flex justify-end">{renderCell(item, actionsKey)}</div>}
            </CardBody>
          </Card>
        </li>
      ))}
    </ul>
  );
}
