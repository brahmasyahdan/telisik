'use client';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { buildChartConfig, type ChartKind } from './chartConfig';
import type { ReportLabels } from './reportFormat';
import type { ApiReportDataset } from '@/types/api';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type Props = {
  dataset: ApiReportDataset;
  kind: ChartKind;
  labels: ReportLabels;
  locale: string;
  title: string;
  messages: { noData: string; weekOf: string };
};

/** Chart satu dataset laporan. Tampilan tabelnya tersedia lewat ReportPanel. */
export default function ReportChart({ dataset, kind, labels, locale, title, messages }: Props) {
  const { resolvedTheme } = useTheme();
  const mode = resolvedTheme === 'dark' ? 'dark' : 'light';
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Sekitar satu label tanggal per 80px lebar chart.
  const maxAxisLabels = Math.min(8, Math.max(2, Math.floor(width / 80)));
  const config = buildChartConfig(dataset, kind, labels, locale, mode, messages, maxAxisLabels);

  return (
    <div ref={containerRef} role="img" aria-label={title} className="w-full" style={{ minHeight: config.height }}>
      <Chart
        key={`${kind}-${mode}`}
        type={config.type}
        series={config.series}
        options={config.options}
        width="100%"
        height={config.height}
      />
    </div>
  );
}
