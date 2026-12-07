import type { Selection } from '@heroui/react';

/** Apakah key terpilih dalam Selection HeroUI (`'all'` = semua). */
export function isKeySelected(selection: Selection, key: number | string): boolean {
  return selection === 'all' || selection.has(key) || selection.has(String(key));
}

/** Pilih / lepas satu key; `'all'` diubah menjadi himpunan eksplisit dari `allKeys`. */
export function toggleKey(
  selection: Selection,
  key: number | string,
  selected: boolean,
  allKeys: (number | string)[]
): Selection {
  const next = new Set<number | string>(
    selection === 'all' ? allKeys : Array.from(selection, (k) => k as number | string)
  );
  next.delete(String(key));
  next.delete(key);
  if (selected) next.add(key);
  return next;
}
