import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  categoryLabel,
  cellText,
  formatDate,
  formatDuration,
  formatHours,
  formatPercent,
  isEmptyDataset,
  isFilterComplete,
  seriesLabel,
  type ReportLabels,
} from './reportFormat';
import { categoryColors, seriesColor } from './reportColors';

const labels: ReportLabels = {
  columns: { pass_rate: 'Pass rate', created: 'Dibuat' },
  caseStatus: { passed: 'Lulus', failed: 'Gagal' },
  runStatus: { in_progress: 'Sedang berjalan' },
  severity: { critical: 'Kritis' },
  bugStatus: { open: 'Terbuka' },
  forecastState: { at_risk: 'Berisiko terlambat' },
  units: { seconds: 'dtk', minutes: 'mnt', hours: 'jam', days: 'hari' },
};

describe('report formatting', () => {
  it('formats durations, hours and percentages in the reader locale', () => {
    expect(formatDuration(45, labels.units)).toBe('45 dtk');
    expect(formatDuration(200, labels.units)).toBe('3 mnt 20 dtk');
    expect(formatDuration(4000, labels.units)).toBe('1 jam 6 mnt');
    expect(formatDuration(null, labels.units)).toBe('–');
    expect(formatHours(30, 'id', labels.units)).toBe('30 jam');
    expect(formatHours(72, 'id', labels.units)).toBe('3 hari');
    expect(formatHours(51.3, 'id', labels.units)).toBe('2,1 hari');
    expect(formatPercent(66.7, 'id')).toBe('66,7%');
    expect(formatPercent(66.7, 'en')).toBe('66.7%');
    expect(formatPercent(null, 'en')).toBe('–');
  });

  it('formats API dates without shifting them by the browser time zone', () => {
    expect(formatDate('2026-12-01', 'en')).toBe('Dec 1, 2026');
    expect(formatDate('2026-12-01', 'id', false)).toBe('1 Des');
  });

  it('translates categories, series and cells', () => {
    expect(categoryLabel('case_status', 'passed', labels, 'id')).toBe('Lulus');
    expect(categoryLabel('date', '2026-12-09', labels, 'en')).toBe('Dec 9');
    expect(categoryLabel('text', 'Sprint 12', labels, 'id')).toBe('Sprint 12');
    expect(seriesLabel('case_status', 'failed', labels)).toBe('Gagal');
    expect(seriesLabel('measure', 'created', labels)).toBe('Dibuat');
    expect(cellText('run_status', 'in_progress', labels, 'id')).toBe('Sedang berjalan');
    expect(cellText('forecast_state', 'at_risk', labels, 'id')).toBe('Berisiko terlambat');
    expect(cellText('number', 1234, labels, 'id')).toBe('1.234');
    expect(cellText('percent', null, labels, 'id')).toBe('–');
  });

  it('detects empty datasets and incomplete custom ranges', () => {
    expect(isEmptyDataset([{ data: [0, null] }, { data: [0] }])).toBe(true);
    expect(isEmptyDataset([{ data: [0, 2] }])).toBe(false);
    expect(isFilterComplete(DEFAULT_FILTERS)).toBe(true);
    expect(isFilterComplete({ ...DEFAULT_FILTERS, period: 'custom', from: '2026-12-01' })).toBe(false);
    expect(isFilterComplete({ ...DEFAULT_FILTERS, period: 'custom', from: '2026-12-05', to: '2026-12-01' })).toBe(
      false
    );
    expect(isFilterComplete({ ...DEFAULT_FILTERS, period: 'custom', from: '2026-12-01', to: '2026-12-05' })).toBe(true);
  });

  it('keeps colours tied to the entity, not to its position', () => {
    expect(seriesColor('passed', 'light')).toBe('#008a17');
    expect(seriesColor('resolved', 'dark')).toBe('#e76624');
    expect(categoryColors('severity', ['minor', 'critical'], 'light')).toEqual(['#ec6a5f', '#8f1d1f']);
    expect(categoryColors('bug_status', ['closed'], 'light')).toEqual(['#f2a600']);
    expect(categoryColors('text', ['a'], 'light')).toBeNull();
  });
});
