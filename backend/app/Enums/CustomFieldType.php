<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum CustomFieldType: string
{
    use HasValues;

    case Text = 'text';
    case Number = 'number';
    case Select = 'select';
    case MultiSelect = 'multi_select';
    case Date = 'date';
    case Checkbox = 'checkbox';

    public function hasOptions(): bool
    {
        return in_array($this, [self::Select, self::MultiSelect], true);
    }
}
