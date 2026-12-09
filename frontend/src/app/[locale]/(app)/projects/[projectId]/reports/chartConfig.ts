import type { ApexOptions } from 'apexcharts';
import { CHART_CHROME, categoryColors, seriesColor, type ChartMode } from './reportColors';
import {
  categoryLabel,
  formatDate,
  formatHours,
  formatNumber,
  formatPercent,
  isStackedMetric,
  seriesLabel,
  type ReportLabels,
} from './reportFormat';
import type { ApiReportDataset, ReportChartTypeUid } from '@/types/api';

export type ChartKind = Exclude<ReportChartTypeUid, 'table'>;

export type ChartConfig = {
  type: 'bar' | 'line' | 'area';
  height: number;
  series: { name: string; data: (number | null)[] }[];
  options: ApexOptions;
};

/** Pemformat nilai sumbu & tooltip sesuai satuan metrik. */
export function valueFormatter(dataset: ApiReportDataset, labels: ReportLabels, locale: string) {
  if (dataset.metric === 'pass_rate_trend') return (v: number | null) => formatPercent(v, locale);
  if (dataset.metric === 'bug_resolution_time') return (v: number | null) => formatHours(v, locale, labels.units);
  return (v: number | null) => (v === null ? '–' : formatNumber(v, locale));
}

/**
 * Pemformat sumbu: satu satuan untuk semua tick (jam atau hari, menurut nilai terbesar),
 * supaya skala tidak tampak loncat seperti "40 jam, 2,5 hari".
 */
export function axisFormatter(dataset: ApiReportDataset, labels: ReportLabels, locale: string, maxValue: number) {
  if (dataset.metric !== 'bug_resolution_time') return valueFormatter(dataset, labels, locale);
  const inDays = maxValue >= 48;
  return (v: number | null) =>
    v === null
      ? '–'
      : inDays
        ? `${formatNumber(v / 24, locale, 1)} ${labels.units.days}`
        : `${formatNumber(v, locale, 1)} ${labels.units.hours}`;
}

/**
 * Opsi ApexCharts untuk satu dataset laporan.
 * Spesifikasi mark: bar tipis dengan ujung data membulat 4px dan celah 2px warna permukaan antar
 * segmen, garis 2px, grid/sumbu hairline, legenda hanya bila ≥ 2 seri, tooltip selalu ada.
 */
export function buildChartConfig(
  dataset: ApiReportDataset,
  kind: ChartKind,
  labels: ReportLabels,
  locale: string,
  mode: ChartMode,
  messages: { noData: string; weekOf: string },
  /** Label sumbu tanggal maksimal (mengikuti lebar chart). */
  maxAxisLabels = 8
): ChartConfig {
  const chrome = CHART_CHROME[mode];
  const horizontal = kind === 'horizontal_bar';
  const type = horizontal ? 'bar' : kind;
  const isBar = type === 'bar';
  const isDate = dataset.category_type === 'date';
  const isWeekly = isDate && dataset.range.interval === 'week';
  const distributed =
    dataset.series.length === 1 ? categoryColors(dataset.category_type, dataset.categories, mode) : null;
  const stacked = isStackedMetric(dataset.metric) && type !== 'line' && dataset.series.length > 1;
  const format = valueFormatter(dataset, labels, locale);
  const isPercent = dataset.metric === 'pass_rate_trend';
  const isCount = !isPercent && dataset.metric !== 'bug_resolution_time';

  const categories = dataset.categories.map((c) => categoryLabel(dataset.category_type, c, labels, locale));
  // Label tanggal ditampilkan berselang supaya tidak terpotong/bertumpuk; tooltip tetap lengkap.
  const labelStep = isDate && !horizontal ? Math.max(1, Math.ceil(categories.length / Math.max(2, maxAxisLabels))) : 1;
  const axisCategories = categories.map((label, i) => (i % labelStep === 0 ? label : ''));
  // Titik yang tidak bertetangga (diapit nilai kosong) tidak terlihat tanpa penanda.
  const hasGaps = dataset.series.some((s) => s.data.some((v) => v === null));
  const series = dataset.series.map((s) => ({ name: seriesLabel(dataset.series_type, s.key, labels), data: s.data }));
  const colors = distributed ?? dataset.series.map((s) => seriesColor(s.key, mode));

  // Nilai terbesar (ditumpuk bila stacked) untuk skala bilangan bulat yang rapi pada hitungan kecil.
  const maxValue = Math.max(
    0,
    ...dataset.categories.map((_, i) => {
      const values = dataset.series.map((s) => s.data[i] ?? 0);
      return stacked ? values.reduce((a, b) => a + b, 0) : Math.max(0, ...values);
    })
  );
  const smallCount = isCount && maxValue < 5;
  const formatAxis = axisFormatter(dataset, labels, locale, maxValue);
  const valueAxis = {
    min: 0,
    max: isPercent ? 100 : smallCount ? Math.max(1, maxValue) : undefined,
    tickAmount: isPercent ? 4 : smallCount ? Math.max(1, maxValue) : undefined,
    forceNiceScale: !isPercent && !smallCount,
    decimalsInFloat: isCount ? 0 : 1,
  };
  const axisLabelStyle = { colors: chrome.muted, fontSize: '11px' };
  const tooltipTitle = (index: number) => {
    const raw = dataset.categories[index];
    if (!isDate || raw === undefined) return categories[index] ?? '';
    return isWeekly ? `${messages.weekOf} ${formatDate(raw, locale)}` : formatDate(raw, locale);
  };

  const options: ApexOptions = {
    chart: {
      toolbar: { show: false },
      zoom: { enabled: false },
      stacked,
      background: 'transparent',
      fontFamily: 'inherit',
      foreColor: chrome.muted,
      animations: { enabled: false },
    },
    theme: { mode },
    colors,
    plotOptions: {
      bar: {
        horizontal,
        distributed: !!distributed,
        borderRadius: 4,
        borderRadiusApplication: 'end',
        borderRadiusWhenStacked: 'last',
        columnWidth: categories.length > 20 ? '70%' : '50%',
        barHeight: '60%',
      },
    },
    dataLabels: { enabled: false },
    stroke: isBar
      ? { show: true, width: 2, colors: [chrome.surface] }
      : { show: true, width: 2, curve: 'straight', lineCap: 'round' },
    fill: type === 'area' ? { type: 'solid', opacity: stacked ? 0.55 : 0.18 } : { opacity: 1 },
    markers: {
      size: !isBar && (hasGaps || categories.length <= 2) ? 4 : 0,
      strokeWidth: 2,
      strokeColors: chrome.surface,
      hover: { size: 6 },
    },
    grid: {
      borderColor: chrome.grid,
      strokeDashArray: 0,
      xaxis: { lines: { show: horizontal } },
      yaxis: { lines: { show: !horizontal } },
      padding: { left: 8, right: 16 },
    },
    legend: {
      show: !distributed && series.length > 1,
      position: 'top',
      horizontalAlign: 'left',
      fontSize: '12px',
      labels: { colors: chrome.text },
      markers: { size: 6, strokeWidth: 0 },
      itemMargin: { horizontal: 8, vertical: 2 },
    },
    xaxis: {
      categories: axisCategories,
      tickPlacement: 'on',
      axisBorder: { show: true, color: chrome.axis },
      axisTicks: { show: false },
      labels: {
        style: axisLabelStyle,
        rotate: 0,
        hideOverlappingLabels: true,
        trim: false,
        ...(horizontal ? { formatter: (value: string) => formatAxis(Number(value)) } : {}),
      },
      ...(horizontal ? valueAxis : {}),
      tooltip: { enabled: false },
      crosshairs: { show: !isBar, stroke: { color: chrome.axis, width: 1, dashArray: 0 } },
    },
    yaxis: horizontal
      ? { labels: { style: axisLabelStyle, maxWidth: 200 } }
      : { ...valueAxis, labels: { style: axisLabelStyle, formatter: (value: number) => formatAxis(value) } },
    tooltip: {
      theme: mode,
      shared: !isBar || stacked,
      intersect: false,
      x: { formatter: (_value: number, opts?: { dataPointIndex: number }) => tooltipTitle(opts?.dataPointIndex ?? 0) },
      y: { formatter: (value: number) => format(value) },
    },
    states: { active: { filter: { type: 'none' } } },
    noData: { text: messages.noData, style: { color: chrome.muted } },
  };

  return {
    type,
    height: horizontal ? Math.max(160, categories.length * 34 + 70) : 300,
    series,
    options,
  };
}
