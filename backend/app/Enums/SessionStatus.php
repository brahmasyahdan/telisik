<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Status sesi exploratory testing. Sesi `in_progress` bisa sedang berjalan atau dijeda
 * (lihat ExploratorySession::isRunning()).
 */
enum SessionStatus: string
{
    use HasValues;

    case Planned = 'planned';
    case InProgress = 'in_progress';
    case Completed = 'completed';
}
