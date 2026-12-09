<?php

namespace App\Http\Requests\Reports;

use App\Enums\ReportPeriod;
use App\Support\Reports\ReportFilters;
use Illuminate\Validation\Rule;

/**
 * Aturan validasi filter laporan, dipakai query string laporan dan body report tersimpan.
 */
final class ReportFilterRules
{
    /**
     * @return array<string, mixed>
     */
    public static function rules(string $prefix = ''): array
    {
        return [
            "{$prefix}period" => ['sometimes', 'nullable', Rule::enum(ReportPeriod::class)],
            "{$prefix}from" => ["required_if:{$prefix}period,custom", 'nullable', 'date_format:Y-m-d'],
            "{$prefix}to" => ["required_if:{$prefix}period,custom", 'nullable', 'date_format:Y-m-d', "after_or_equal:{$prefix}from"],
            "{$prefix}interval" => ['sometimes', 'nullable', Rule::in(ReportFilters::INTERVALS)],
            "{$prefix}run_ids" => ['sometimes', 'nullable', 'array', 'max:50'],
            "{$prefix}run_ids.*" => ['integer'],
            "{$prefix}tag_ids" => ['sometimes', 'nullable', 'array', 'max:50'],
            "{$prefix}tag_ids.*" => ['integer'],
        ];
    }

    /**
     * Rentang tanggal kustom dibatasi supaya deret harian tidak meledak.
     *
     * @param  array<string, mixed>  $filters
     */
    public static function rangeTooLong(array $filters): bool
    {
        if (($filters['period'] ?? null) !== ReportPeriod::Custom->value || empty($filters['from']) || empty($filters['to'])) {
            return false;
        }

        return strtotime((string) $filters['to']) - strtotime((string) $filters['from']) > 3 * 366 * 86400;
    }
}
