<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum TestCaseType: string
{
    use HasValues;

    case Other = 'other';
    case Security = 'security';
    case Performance = 'performance';
    case Accessibility = 'accessibility';
    case Functional = 'functional';
    case Acceptance = 'acceptance';
    case Usability = 'usability';
    case SmokeSanity = 'smoke_sanity';
    case Compatibility = 'compatibility';
    case Destructive = 'destructive';
    case Regression = 'regression';
    case Automated = 'automated';
    case Manual = 'manual';
}
