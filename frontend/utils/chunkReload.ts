/**
 * Pemulihan dari ChunkLoadError: tab yang masih memegang daftar chunk lama meminta file yang sudah
 * tidak ada di server (mis. `next dev` di-restart sehingga `static/chunks` dihapus, atau deploy baru).
 * Biasanya terpicu oleh import dinamis milik library, seperti animasi HeroUI (`@heroui/dom-animation`)
 * yang baru dimuat saat tombol/tooltip/modal pertama kali dipakai. Memuat ulang halaman sekali
 * membuat browser memakai daftar chunk yang baru.
 */

export const CHUNK_RELOAD_KEY = 'telisik-chunk-reload-at';

/** Jeda minimum antar-reload otomatis, supaya chunk yang memang rusak tidak membuat reload berulang. */
export const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

const CHUNK_MESSAGE = /Loading (CSS )?chunk [^\s]+ failed|Failed to fetch dynamically imported module/i;

export function isChunkLoadError(reason: unknown): boolean {
  if (!reason || typeof reason !== 'object') return typeof reason === 'string' && CHUNK_MESSAGE.test(reason);
  const { name, message } = reason as { name?: unknown; message?: unknown };
  return name === 'ChunkLoadError' || (typeof message === 'string' && CHUNK_MESSAGE.test(message));
}

type ReloadDeps = {
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  reload: () => void;
  now?: number;
};

/**
 * Muat ulang halaman bila `reason` adalah ChunkLoadError dan belum ada reload otomatis dalam
 * {@link CHUNK_RELOAD_COOLDOWN_MS}. Mengembalikan `true` bila reload dijalankan.
 */
export function reloadOnChunkError(reason: unknown, { storage, reload, now = Date.now() }: ReloadDeps): boolean {
  if (!isChunkLoadError(reason)) return false;
  try {
    const last = Number(storage?.getItem(CHUNK_RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && now - last < CHUNK_RELOAD_COOLDOWN_MS) return false;
    storage?.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // sessionStorage tidak tersedia (mode privat ketat): tetap reload sekali.
  }
  reload();
  return true;
}

function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Versi untuk browser: memakai sessionStorage dan `location.reload()`. */
export function reloadPageOnChunkError(reason: unknown): boolean {
  if (typeof window === 'undefined') return false;
  return reloadOnChunkError(reason, { storage: sessionStorageOrNull(), reload: () => window.location.reload() });
}
