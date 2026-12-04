<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Cara penulisan test case: teks bebas (expected result tunggal) atau langkah-langkah.
 */
enum ContentMode: string
{
    use HasValues;

    case Text = 'text';
    case Steps = 'steps';
}
