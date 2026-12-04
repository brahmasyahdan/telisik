<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum TestRunStatus: string
{
    use HasValues;

    case New = 'new';
    case InProgress = 'in_progress';
    case UnderReview = 'under_review';
    case Rejected = 'rejected';
    case Done = 'done';
    case Closed = 'closed';
}
