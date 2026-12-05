<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum BugStatus: string
{
    use HasValues;

    case Open = 'open';
    case InProgress = 'in_progress';
    case Resolved = 'resolved';
    case Closed = 'closed';
    case Reopened = 'reopened';

    /**
     * Bug yang masih perlu ditangani (belum resolved/closed).
     *
     * @return list<self>
     */
    public static function active(): array
    {
        return [self::Open, self::InProgress, self::Reopened];
    }
}
