<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Jenis catatan dalam sesi exploratory testing.
 */
enum SessionEntryType: string
{
    use HasValues;

    case Note = 'note';
    case Observation = 'observation';
    case Question = 'question';
    case Bug = 'bug';
}
