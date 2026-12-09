<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Bentuk tampilan report. Bar dengan beberapa seri selalu ditumpuk (stacked).
 */
enum ReportChartType: string
{
    use HasValues;

    case Bar = 'bar';
    case HorizontalBar = 'horizontal_bar';
    case Line = 'line';
    case Area = 'area';
    case Table = 'table';
}
