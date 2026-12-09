import { describe, expect, it } from 'vitest';
import { axisFormatter, buildChartConfig } from './chartConfig';
import type { ReportLabels } from './reportFormat';
import type { ApiReportDataset } from '@/types/api';

const labels: ReportLabels = {
  columns: { bugs: 'Bug', pass_rate: 'Pass rate' },
  caseStatus: { passed: 'Lulus', failed: 'Gagal' },
  runStatus: {},
  severity: { critical: 'Kritis', minor: 'Minor' },
  bugStatus: {},
  forecastState: {},
  units: { seconds: 'dtk', minutes: 'mnt', hours: 'jam', days: 'hari' },
};
const messages = { noData: 'Kosong', weekOf: 'Minggu' };
const range = { from: '2026-12-01', to: '2026-12-02', interval: 'week' as const, timezone: 'Asia/Jakarta' };

function dataset(partial: Partial<ApiReportDataset>): ApiReportDataset {
  return {
    metric: 'execution_trend',
    range,
    category_type: 'date',
    categories: ['2026-11-30', '2026-12-07'],
    series: [
      { key: 'passed', data: [2, 1] },
      { key: 'failed', data: [1, 0] },
    ],
    series_type: 'case_status',
    columns: [],
    rows: [],
    ...partial,
  };
}

describe('buildChartConfig', () => {
  it('stacks status parts with status colours, a legend and a surface gap', () => {
    const config = buildChartConfig(dataset({}), 'bar', labels, 'id', 'light', messages);
    expect(config.type).toBe('bar');
    expect(config.series.map((s) => s.name)).toEqual(['Lulus', 'Gagal']);
    expect(config.options.chart?.stacked).toBe(true);
    expect(config.options.colors).toEqual(['#008a17', '#ec4647']);
    expect(config.options.legend?.show).toBe(true);
    expect(config.options.stroke).toMatchObject({ width: 2, colors: ['#ffffff'] });
    // Skala bilangan bulat untuk hitungan kecil (maks tumpukan = 3).
    expect(config.options.yaxis).toMatchObject({ min: 0, max: 3, tickAmount: 3 });
    const title = (config.options.tooltip?.x as { formatter: (v: number, o: { dataPointIndex: number }) => string })
      .formatter;
    expect(title(0, { dataPointIndex: 1 })).toBe('Minggu 7 Des 2026');
  });

  it('colours a single series by its ordered categories and hides the legend', () => {
    const config = buildChartConfig(
      dataset({
        metric: 'bugs_by_severity',
        category_type: 'severity',
        categories: ['critical', 'minor'],
        series: [{ key: 'bugs', data: [3, 9] }],
        series_type: 'measure',
      }),
      'horizontal_bar',
      labels,
      'id',
      'dark',
      messages
    );
    expect(config.options.plotOptions?.bar?.horizontal).toBe(true);
    expect(config.options.plotOptions?.bar?.distributed).toBe(true);
    expect(config.options.colors).toEqual(['#ffa39b', '#d4453d']);
    expect(config.options.legend?.show).toBe(false);
    expect(config.options.xaxis?.categories).toEqual(['Kritis', 'Minor']);
    expect(config.height).toBe(160);
  });

  it('draws pass rate as an unstacked line on a 0–100% axis', () => {
    const config = buildChartConfig(
      dataset({ metric: 'pass_rate_trend', series: [{ key: 'pass_rate', data: [50, null] }], series_type: 'measure' }),
      'line',
      labels,
      'en',
      'light',
      messages
    );
    expect(config.type).toBe('line');
    expect(config.options.chart?.stacked).toBe(false);
    expect(config.options.yaxis).toMatchObject({ min: 0, max: 100 });
    const format = (config.options.yaxis as { labels: { formatter: (v: number) => string } }).labels.formatter;
    expect(format(66.66)).toBe('66.7%');
    // Nilai kosong → titik diberi penanda 8px supaya titik tunggal tetap terlihat.
    expect(config.options.markers?.size).toBe(4);
  });

  it('keeps one unit on the time-to-resolve axis', () => {
    const resolution = dataset({ metric: 'bug_resolution_time', series: [{ key: 'avg_hours', data: [30, 72] }] });
    expect(axisFormatter(resolution, labels, 'id', 72)(24)).toBe('1 hari');
    expect(axisFormatter(resolution, labels, 'id', 30)(24)).toBe('24 jam');
  });

  it('thins out long date axes instead of truncating labels', () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    const config = buildChartConfig(
      dataset({ categories: days, series: [{ key: 'passed', data: days.map(() => 1) }] }),
      'bar',
      labels,
      'id',
      'light',
      messages
    );
    const shown = (config.options.xaxis?.categories as string[]).filter(Boolean);
    expect(shown).toEqual(['1 Nov', '5 Nov', '9 Nov', '13 Nov', '17 Nov', '21 Nov', '25 Nov', '29 Nov']);
    expect(config.options.xaxis?.labels?.trim).toBe(false);
  });
});
