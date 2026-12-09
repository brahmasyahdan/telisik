<?php

namespace App\Support\Reports;

use App\Enums\ReportPeriod;
use Carbon\CarbonImmutable;

/**
 * Filter laporan: periode (relatif atau tanggal tertentu), interval deret waktu, run, dan tag.
 * Bentuk array-nya juga yang disimpan di saved_reports.filters.
 */
final class ReportFilters
{
    public const INTERVALS = ['day', 'week'];

    /**
     * @param  list<int>  $runIds
     * @param  list<int>  $tagIds
     */
    public function __construct(
        public readonly ReportPeriod $period = ReportPeriod::Last30Days,
        public readonly ?string $from = null,
        public readonly ?string $to = null,
        public readonly ?string $interval = null,
        public readonly array $runIds = [],
        public readonly array $tagIds = [],
    ) {}

    /**
     * @param  array<string, mixed>  $data  input yang sudah divalidasi (lihat ReportFilterRules)
     */
    public static function fromArray(array $data): self
    {
        $period = ReportPeriod::tryFrom((string) ($data['period'] ?? '')) ?? ReportPeriod::Last30Days;
        $ids = fn (string $key) => array_values(array_unique(array_map('intval', (array) ($data[$key] ?? []))));
        $interval = in_array($data['interval'] ?? null, self::INTERVALS, true) ? $data['interval'] : null;

        return new self(
            period: $period,
            from: $period === ReportPeriod::Custom ? ($data['from'] ?? null) : null,
            to: $period === ReportPeriod::Custom ? ($data['to'] ?? null) : null,
            interval: $interval,
            runIds: $ids('run_ids'),
            tagIds: $ids('tag_ids'),
        );
    }

    /**
     * @return array{period: string, from: ?string, to: ?string, interval: ?string, run_ids: list<int>, tag_ids: list<int>}
     */
    public function toArray(): array
    {
        return [
            'period' => $this->period->value,
            'from' => $this->from,
            'to' => $this->to,
            'interval' => $this->interval,
            'run_ids' => $this->runIds,
            'tag_ids' => $this->tagIds,
        ];
    }

    /**
     * Rentang tanggal lokal (awal hari s.d. akhir hari) di zona waktu pembaca.
     *
     * @param  CarbonImmutable  $earliest  awal data project, untuk periode "semua"
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    public function range(string $timezone, CarbonImmutable $earliest, ?CarbonImmutable $now = null): array
    {
        $today = ($now ?? CarbonImmutable::now())->setTimezone($timezone)->startOfDay();

        if ($this->period === ReportPeriod::Custom && $this->from && $this->to) {
            return [
                CarbonImmutable::parse($this->from, $timezone)->startOfDay(),
                CarbonImmutable::parse($this->to, $timezone)->endOfDay(),
            ];
        }
        if ($this->period === ReportPeriod::All) {
            $start = $earliest->setTimezone($timezone)->startOfDay();

            return [$start->lessThan($today) ? $start : $today, $today->endOfDay()];
        }

        $days = $this->period->days() ?? 30;

        return [$today->subDays($days - 1), $today->endOfDay()];
    }

    /**
     * Interval deret waktu: pilihan pengguna, atau otomatis (harian sampai 45 hari, lalu mingguan).
     */
    public function intervalFor(CarbonImmutable $from, CarbonImmutable $to): string
    {
        return $this->interval ?? ($from->diffInDays($to) > 45 ? 'week' : 'day');
    }
}
