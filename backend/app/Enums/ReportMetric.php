<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Metrik yang bisa ditampilkan di halaman laporan dan disimpan sebagai report.
 */
enum ReportMetric: string
{
    use HasValues;

    case ExecutionTrend = 'execution_trend';
    case PassRateTrend = 'pass_rate_trend';
    case StatusDistribution = 'status_distribution';
    case RunProgress = 'run_progress';
    case TesterActivity = 'tester_activity';
    case BugsBySeverity = 'bugs_by_severity';
    case BugsByStatus = 'bugs_by_status';
    case BugsByFolder = 'bugs_by_folder';
    case BugTrend = 'bug_trend';
    case BugResolutionTime = 'bug_resolution_time';

    /**
     * Tipe chart yang masuk akal untuk metrik ini (yang pertama = bawaan).
     *
     * @return list<ReportChartType>
     */
    public function chartTypes(): array
    {
        return match ($this) {
            self::ExecutionTrend, self::BugTrend => [ReportChartType::Bar, ReportChartType::Line, ReportChartType::Area, ReportChartType::Table],
            self::PassRateTrend => [ReportChartType::Line, ReportChartType::Area, ReportChartType::Bar, ReportChartType::Table],
            self::StatusDistribution, self::RunProgress, self::TesterActivity, self::BugsByFolder => [ReportChartType::HorizontalBar, ReportChartType::Bar, ReportChartType::Table],
            self::BugsBySeverity, self::BugsByStatus, self::BugResolutionTime => [ReportChartType::Bar, ReportChartType::HorizontalBar, ReportChartType::Table],
        };
    }

    public function defaultChartType(): ReportChartType
    {
        return $this->chartTypes()[0];
    }

    /**
     * Metrik deret waktu memakai interval (hari/minggu).
     */
    public function isTimeSeries(): bool
    {
        return in_array($this, [self::ExecutionTrend, self::PassRateTrend, self::BugTrend], true);
    }
}
