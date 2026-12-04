<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum TestRunSource: string
{
    use HasValues;

    case Manual = 'manual';
    case Junit = 'junit';
}
