import { describe, expect, it, vi } from 'vitest';
import { CHUNK_RELOAD_COOLDOWN_MS, CHUNK_RELOAD_KEY, isChunkLoadError, reloadOnChunkError } from './chunkReload';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('isChunkLoadError', () => {
  it('mengenali ChunkLoadError webpack dan import dinamis yang gagal', () => {
    const webpack = new Error(
      'Loading chunk _app-pages-browser_node_modules_heroui_dom-animation_dist_index_mjs failed.\n(error: http://localhost:3000/_next/static/chunks/x.js)'
    );
    webpack.name = 'ChunkLoadError';
    expect(isChunkLoadError(webpack)).toBe(true);
    expect(isChunkLoadError(new Error('Loading chunk 123 failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk 9 failed.'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /a.js'))).toBe(true);
  });

  it('mengabaikan error lain', () => {
    expect(isChunkLoadError(new Error('Network Error'))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError({ message: 42 })).toBe(false);
  });
});

describe('reloadOnChunkError', () => {
  const chunkError = Object.assign(new Error('Loading chunk 1 failed.'), { name: 'ChunkLoadError' });

  it('memuat ulang sekali lalu menahan diri selama jeda', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    expect(reloadOnChunkError(chunkError, { storage, reload, now: 1_000_000 })).toBe(true);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBe('1000000');
    expect(reloadOnChunkError(chunkError, { storage, reload, now: 1_000_000 + 5_000 })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('boleh memuat ulang lagi setelah jeda lewat', () => {
    const storage = memoryStorage({ [CHUNK_RELOAD_KEY]: '1000' });
    const reload = vi.fn();
    expect(reloadOnChunkError(chunkError, { storage, reload, now: 1000 + CHUNK_RELOAD_COOLDOWN_MS })).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('tidak memuat ulang untuk error biasa', () => {
    const reload = vi.fn();
    expect(reloadOnChunkError(new Error('boom'), { storage: memoryStorage(), reload })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('tetap memuat ulang bila storage tidak bisa dipakai', () => {
    const reload = vi.fn();
    const storage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => undefined,
    };
    expect(reloadOnChunkError(chunkError, { storage, reload })).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });
});
