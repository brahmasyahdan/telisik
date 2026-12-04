<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum AutomationStatus: string
{
    use HasValues;

    case Automated = 'automated';
    case NotRequired = 'automation_not_required';
    case CannotBeAutomated = 'cannot_be_automated';
    case Obsolete = 'obsolete';
}
