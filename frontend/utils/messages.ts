/** `steps_to_reproduce` → `stepsToReproduce` (tingkat tipe). */
export type CamelCase<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : S;

/** Objek pesan dengan kunci camelCase dari daftar kunci snake_case. */
export type MessagesOf<K extends readonly string[]> = { [P in K[number] as CamelCase<P>]: string };

export function toCamelCase(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

/**
 * Ambil sekumpulan pesan dari satu namespace next-intl sekaligus, di server component,
 * untuk diteruskan ke client component sebagai props.
 */
export function pickMessages<const K extends readonly string[]>(t: (key: string) => string, keys: K): MessagesOf<K> {
  return Object.fromEntries(keys.map((key) => [toCamelCase(key), t(key)])) as MessagesOf<K>;
}

/**
 * Seperti pickMessages, tetapi kunci dipertahankan apa adanya (untuk peta nilai enum API,
 * mis. `in_progress` → label).
 */
export function pickRecord<const K extends readonly string[]>(
  t: (key: string) => string,
  keys: K
): Record<K[number], string> {
  return Object.fromEntries(keys.map((key) => [key, t(key)])) as Record<K[number], string>;
}
