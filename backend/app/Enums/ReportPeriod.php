<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Periode laporan. Periode relatif dihitung ulang setiap kali report dibuka.
 */
enum ReportPeriod: string
{
    use HasValues;

    case Last7Days = '7d';
    case Last30Days = '30d';
    case Last90Days = '90d';
    case Last365Days = '365d';
    case All = 'all';
    case Custom = 'custom';

    public function days(): ?int
    {
        return match ($this) {
            self::Last7Days => 7,
            self::Last30Days => 30,
            self::Last90Days => 90,
            self::Last365Days => 365,
            default => null,
        };
    }
}
