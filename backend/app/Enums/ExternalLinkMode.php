<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Cara bug dikirim ke issue tracker: membuat issue baru atau menambah komentar ke issue yang ada.
 */
enum ExternalLinkMode: string
{
    use HasValues;

    case Create = 'create';
    case Comment = 'comment';
}
