<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum TestCasePriority: string
{
    use HasValues;

    case Critical = 'critical';
    case High = 'high';
    case Medium = 'medium';
    case Low = 'low';
}
