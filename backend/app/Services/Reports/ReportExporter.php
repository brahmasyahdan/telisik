<?php

namespace App\Services\Reports;

use App\Models\SavedReport;
use App\Models\Tag;
use App\Models\TestRun;
use App\Models\User;
use Carbon\CarbonImmutable;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Export dataset report tersimpan ke CSV (angka mentah, untuk spreadsheet) atau PDF
 * (ringkasan + grafik batang sederhana + tabel, siap dicetak).
 */
class ReportExporter
{
    /** Warna seri untuk PDF; sama dengan palet chart di frontend (mode terang). */
    private const SERIES_COLORS = [
        'passed' => '#008a17', 'failed' => '#ec4647', 'blocked' => '#6a4ce2', 'retest' => '#f2a600',
        'skipped' => '#8a8a8a', 'untested' => '#d4d4d8',
        'created' => '#257de0', 'active' => '#257de0', 'resolved' => '#f47230',
    ];

    private const CATEGORY_COLORS = [
        'severity' => ['critical' => '#8f1d1f', 'major' => '#c9302f', 'minor' => '#ec6a5f', 'trivial' => '#f3a29a'],
        'bug_status' => ['open' => '#257de0', 'in_progress' => '#f47230', 'resolved' => '#00b894', 'closed' => '#f2a600', 'reopened' => '#ee7fac'],
        'case_status' => ['passed' => '#008a17', 'failed' => '#ec4647', 'blocked' => '#6a4ce2', 'retest' => '#f2a600', 'skipped' => '#8a8a8a'],
    ];

    private const DEFAULT_COLOR = '#257de0';

    private const MAX_CHART_ROWS = 40;

    /**
     * @param  array<string, mixed>  $dataset
     * @param  resource  $out
     */
    public function csv(array $dataset, $out): void
    {
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, array_map(fn ($column) => $this->columnLabel($column, withUnit: true), $dataset['columns']), escape: '');
        foreach ($dataset['rows'] as $row) {
            fputcsv($out, array_map(fn ($column) => $this->csvValue($column['type'], $row[$column['key']] ?? null), $dataset['columns']), escape: '');
        }
    }

    /**
     * @param  array<string, mixed>  $dataset
     */
    public function pdf(SavedReport $report, array $dataset, ?User $viewer): string
    {
        $options = new Options;
        $options->setIsRemoteEnabled(false);
        $options->setDefaultFont('DejaVu Sans');
        $options->setChroot(resource_path('views'));

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml(view('reports.pdf', [
            'report' => $report,
            'projectName' => $report->project->name,
            'metricLabel' => __('telisik.reports.metrics.'.$report->metric->value),
            'rangeLabel' => $this->rangeLabel($dataset['range']),
            'filterLines' => $this->filterLines($report),
            'generatedAt' => CarbonImmutable::now($dataset['range']['timezone'])->translatedFormat('j F Y H:i'),
            'viewerName' => $viewer?->name,
            'chart' => $report->chart_type->value === 'table' ? null : $this->chartRows($dataset),
            'columns' => array_map(fn ($column) => ['label' => $this->columnLabel($column), 'numeric' => ! in_array($column['type'], ['text', 'date', 'case_status', 'run_status', 'severity', 'bug_status', 'forecast_state'], true)], $dataset['columns']),
            'rows' => array_map(fn ($row) => array_map(fn ($column) => $this->displayValue($column['type'], $row[$column['key']] ?? null), $dataset['columns']), $dataset['rows']),
        ])->render());
        $dompdf->setPaper('A4', count($dataset['columns']) > 7 ? 'landscape' : 'portrait');
        $dompdf->render();

        return (string) $dompdf->output();
    }

    /**
     * Baris grafik batang PDF: label kategori + segmen per seri (lebar relatif terhadap nilai terbesar).
     *
     * @param  array<string, mixed>  $dataset
     * @return array{legend: list<array{label: string, color: string}>, rows: list<array{label: string, total: string, segments: list<array{width: float, color: string}>, rest: float}>}|null
     */
    private function chartRows(array $dataset): ?array
    {
        $categories = $dataset['categories'];
        if ($categories === [] || count($categories) > self::MAX_CHART_ROWS) {
            return null;
        }
        $series = $dataset['series'];
        $distributed = count($series) === 1 && isset(self::CATEGORY_COLORS[$dataset['category_type']]);
        $totals = [];
        foreach ($categories as $i => $category) {
            $totals[$i] = array_sum(array_map(fn ($s) => (float) ($s['data'][$i] ?? 0), $series));
        }
        $max = max($totals) ?: 1;
        $isPercent = $series[0]['key'] === 'pass_rate';
        $isHours = $series[0]['key'] === 'avg_hours';

        $rows = [];
        foreach ($categories as $i => $category) {
            $segments = [];
            foreach ($series as $s) {
                $value = (float) ($s['data'][$i] ?? 0);
                if ($value <= 0) {
                    continue;
                }
                $color = $distributed
                    ? (self::CATEGORY_COLORS[$dataset['category_type']][$category] ?? self::DEFAULT_COLOR)
                    : (self::SERIES_COLORS[$s['key']] ?? self::DEFAULT_COLOR);
                $segments[] = ['width' => round($value / $max * 100, 2), 'color' => $color];
            }
            $total = $totals[$i];
            $rows[] = [
                'label' => $this->categoryLabel($dataset['category_type'], $category),
                'total' => match (true) {
                    $isPercent => $series[0]['data'][$i] === null ? '–' : $this->number((float) $total, 1).'%',
                    $isHours => $series[0]['data'][$i] === null ? '–' : $this->hours((float) $total),
                    default => $this->number($total, 0),
                },
                'segments' => $segments,
                'rest' => max(0, 100 - array_sum(array_column($segments, 'width'))),
            ];
        }

        $legend = $distributed || count($series) === 1 ? [] : array_map(fn ($s) => [
            'label' => $this->seriesLabel($dataset['series_type'], $s['key']),
            'color' => self::SERIES_COLORS[$s['key']] ?? self::DEFAULT_COLOR,
        ], $series);

        return ['legend' => $legend, 'rows' => $rows];
    }

    /**
     * @param  array{key: string, type: string}  $column
     */
    private function columnLabel(array $column, bool $withUnit = false): string
    {
        $label = __('telisik.reports.columns.'.$column['key']);
        if (! $withUnit) {
            return $label;
        }

        return match ($column['type']) {
            'percent' => "{$label} (%)",
            'duration' => $label.' ('.__('telisik.reports.units.seconds').')',
            'hours' => $label.' ('.__('telisik.reports.units.hours').')',
            default => $label,
        };
    }

    private function csvValue(string $type, mixed $value): mixed
    {
        if ($value === null) {
            return '';
        }

        return match ($type) {
            'case_status', 'run_status', 'severity', 'bug_status', 'forecast_state' => $this->categoryLabel($type, (string) $value),
            default => $value,
        };
    }

    private function displayValue(string $type, mixed $value): string
    {
        if ($value === null || $value === '') {
            return '–';
        }

        return match ($type) {
            'case_status', 'run_status', 'severity', 'bug_status', 'forecast_state' => $this->categoryLabel($type, (string) $value),
            'date' => CarbonImmutable::parse((string) $value)->translatedFormat('j M Y'),
            'percent' => $this->number((float) $value, 1).'%',
            'duration' => $this->duration((int) $value),
            'hours' => $this->hours((float) $value),
            'number' => $this->number((float) $value, 0),
            default => (string) $value,
        };
    }

    private function categoryLabel(string $type, string $value): string
    {
        return match ($type) {
            'case_status' => __('telisik.reports.case_statuses.'.$value),
            'run_status' => __('telisik.reports.run_statuses.'.$value),
            'severity' => __('telisik.tracker.severities.'.$value),
            'bug_status' => __('telisik.tracker.statuses.'.$value),
            'forecast_state' => __('telisik.reports.forecast_states.'.$value),
            'date' => CarbonImmutable::parse($value)->translatedFormat('j M Y'),
            default => $value,
        };
    }

    private function seriesLabel(string $seriesType, string $key): string
    {
        return $seriesType === 'case_status'
            ? __('telisik.reports.case_statuses.'.$key)
            : __('telisik.reports.columns.'.$key);
    }

    /**
     * @param  array{from: string, to: string, interval: string, timezone: string}  $range
     */
    private function rangeLabel(array $range): string
    {
        $format = fn (string $date) => CarbonImmutable::parse($date)->translatedFormat('j M Y');

        return $format($range['from']).' – '.$format($range['to']).' ('.$range['timezone'].')';
    }

    /**
     * @return list<string>
     */
    private function filterLines(SavedReport $report): array
    {
        $filters = $report->reportFilters();
        $lines = [__('telisik.reports.periods.'.$filters->period->value)];
        if ($filters->runIds) {
            $names = TestRun::withTrashed()->where('project_id', $report->project_id)->whereIn('id', $filters->runIds)->orderBy('name')->pluck('name')->all();
            $lines[] = __('telisik.reports.columns.run').': '.implode(', ', $names);
        }
        if ($filters->tagIds) {
            $names = Tag::where('project_id', $report->project_id)->whereIn('id', $filters->tagIds)->orderBy('name')->pluck('name')->all();
            $lines[] = __('telisik.reports.tags').': '.implode(', ', $names);
        }

        return $lines;
    }

    private function number(float $value, int $decimals): string
    {
        $comma = app()->getLocale() === 'id';

        return number_format($value, $decimals, $comma ? ',' : '.', $comma ? '.' : ',');
    }

    private function duration(int $seconds): string
    {
        if ($seconds < 60) {
            return $seconds.' '.__('telisik.reports.units.s');
        }
        $minutes = intdiv($seconds, 60);
        if ($minutes < 60) {
            return $minutes.' '.__('telisik.reports.units.m').' '.($seconds % 60).' '.__('telisik.reports.units.s');
        }

        return intdiv($minutes, 60).' '.__('telisik.reports.units.h').' '.($minutes % 60).' '.__('telisik.reports.units.m');
    }

    private function hours(float $hours): string
    {
        return $hours >= 48
            ? $this->number($hours / 24, 1).' '.__('telisik.reports.units.days')
            : $this->number($hours, 1).' '.__('telisik.reports.units.hours');
    }
}
