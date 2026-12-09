import type { ReportCategoryType } from '@/types/api';

export type ChartMode = 'light' | 'dark';

/*
 * Palet chart laporan, divalidasi dengan validator palet (skill dataviz):
 * - Status eksekusi: passed/failed/blocked/retest lolos semua cek CVD di kedua mode (ΔE ≥ 8);
 *   skipped/untested sengaja abu-abu netral ("tidak dikerjakan").
 * - Severity: ramp merah ordinal (makin parah makin menonjol), lolos cek --ordinal di kedua mode.
 * - Seri umum (dibuat/resolved, status bug): urutan kategorikal tetap, lolos cek adjacent.
 * Teks tidak pernah memakai warna seri; legenda, tooltip, dan tampilan tabel selalu tersedia.
 */
const STATUS: Record<ChartMode, Record<string, string>> = {
  light: {
    passed: '#008a17',
    failed: '#ec4647',
    blocked: '#6a4ce2',
    retest: '#f2a600',
    skipped: '#8a8a8a',
    untested: '#d4d4d8',
  },
  dark: {
    passed: '#0a9a20',
    failed: '#f0605f',
    blocked: '#9887ef',
    retest: '#d28e05',
    skipped: '#8a8a8a',
    untested: '#3f3f46',
  },
};

const SEVERITY: Record<ChartMode, Record<string, string>> = {
  light: { critical: '#8f1d1f', major: '#c9302f', minor: '#ec6a5f', trivial: '#f3a29a' },
  dark: { critical: '#ffa39b', major: '#f26b62', minor: '#d4453d', trivial: '#a8352f' },
};

const CATEGORICAL: Record<ChartMode, string[]> = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
};

const BUG_STATUS_ORDER = ['open', 'in_progress', 'resolved', 'closed', 'reopened'];

/** Seri ukuran (bukan status): warna mengikuti entitasnya, bukan urutannya. */
const MEASURE_SLOT: Record<string, number> = { created: 0, active: 0, resolved: 1 };

export const CHART_CHROME: Record<
  ChartMode,
  { surface: string; text: string; muted: string; grid: string; axis: string }
> = {
  light: { surface: '#ffffff', text: '#191919', muted: '#666666', grid: '#e7e7e7', axis: '#c2c2c2' },
  dark: { surface: '#18181b', text: '#efefef', muted: '#9c9c9c', grid: '#303030', axis: '#474747' },
};

export function seriesColor(key: string, mode: ChartMode): string {
  return STATUS[mode][key] ?? CATEGORICAL[mode][MEASURE_SLOT[key] ?? 0];
}

/** Warna per kategori untuk satu seri yang kategorinya punya arti (status, severity). Null = satu warna. */
export function categoryColors(type: ReportCategoryType, categories: string[], mode: ChartMode): string[] | null {
  switch (type) {
    case 'case_status':
      return categories.map((c) => STATUS[mode][c] ?? CATEGORICAL[mode][0]);
    case 'severity':
      return categories.map((c) => SEVERITY[mode][c] ?? CATEGORICAL[mode][0]);
    case 'bug_status':
      return categories.map((c) => CATEGORICAL[mode][Math.max(0, BUG_STATUS_ORDER.indexOf(c))]);
    default:
      return null;
  }
}
