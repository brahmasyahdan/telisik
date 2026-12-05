<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum ExternalSyncState: string
{
    use HasValues;

    case Pending = 'pending';
    case Synced = 'synced';
    case Failed = 'failed';
}
