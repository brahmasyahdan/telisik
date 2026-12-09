<?php

namespace App\Support\Reports;

use App\Models\Project;
use Carbon\CarbonImmutable;

/**
 * Filter yang sudah diterapkan ke satu project: rentang waktu lokal dan UTC, interval, dan zona waktu.
 */
final class ReportScope
{
    public readonly CarbonImmutable $fromUtc;

    public readonly CarbonImmutable $toUtc;

    public readonly string $interval;

    public function __construct(
        public readonly Project $project,
        public readonly ReportFilters $filters,
        public readonly string $timezone,
        public readonly CarbonImmutable $from,
        public readonly CarbonImmutable $to,
    ) {
        $appTimezone = (string) config('app.timezone');
        $this->fromUtc = $from->setTimezone($appTimezone);
        $this->toUtc = $to->setTimezone($appTimezone);
        $this->interval = $filters->intervalFor($from, $to);
    }

    /**
     * Awal tiap bucket (tanggal lokal Y-m-d) dari awal sampai akhir rentang.
     *
     * @return list<string>
     */
    public function buckets(): array
    {
        $cursor = $this->interval === 'week' ? $this->from->startOfWeek(CarbonImmutable::MONDAY) : $this->from->startOfDay();
        $buckets = [];
        while ($cursor->lessThanOrEqualTo($this->to)) {
            $buckets[] = $cursor->toDateString();
            $cursor = $this->interval === 'week' ? $cursor->addWeek() : $cursor->addDay();
        }

        return $buckets;
    }

    /**
     * Ekspresi SQL awal bucket (tanggal lokal) untuk kolom timestamp UTC.
     *
     * @return array{0: string, 1: list<string>}
     */
    public function bucketSql(string $column): array
    {
        $local = "(({$column}) AT TIME ZONE ?) AT TIME ZONE ?";
        $sql = $this->interval === 'week' ? "date(date_trunc('week', {$local}))" : "date({$local})";

        return [$sql, [(string) config('app.timezone'), $this->timezone]];
    }

    /**
     * @return array{from: string, to: string, interval: string, timezone: string}
     */
    public function toArray(): array
    {
        return [
            'from' => $this->from->toDateString(),
            'to' => $this->to->toDateString(),
            'interval' => $this->interval,
            'timezone' => $this->timezone,
        ];
    }
}
