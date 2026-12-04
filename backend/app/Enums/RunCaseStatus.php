<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum RunCaseStatus: string
{
    use HasValues;

    case Untested = 'untested';
    case Passed = 'passed';
    case Failed = 'failed';
    case Blocked = 'blocked';
    case Retest = 'retest';
    case Skipped = 'skipped';

    /**
     * Status yang dianggap "sudah dieksekusi" untuk progres.
     */
    public function isExecuted(): bool
    {
        return $this !== self::Untested;
    }
}
