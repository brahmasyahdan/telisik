import { apiBaseUrl } from '@/lib/api/client';

/**
 * Konfigurasi runtime frontend.
 *
 * Catatan: `apiServer` dipertahankan untuk modul *Control.ts lama yang belum
 * dimigrasikan ke `lib/api`. Modul baru wajib memakai `lib/api/client`.
 */
const Config = {
  get isProduction() {
    return process.env.NODE_ENV === 'production';
  },

  /** Base URL API, mis. http://localhost:8000/api/v1 (NEXT_PUBLIC_API_URL) */
  get apiServer() {
    return apiBaseUrl();
  },

  // set 'NEXT_PUBLIC_IS_DEMO=true' in frontend/.env.local
  isDemoSite: process.env.NEXT_PUBLIC_IS_DEMO === 'true' || false,
};

export default Config;
