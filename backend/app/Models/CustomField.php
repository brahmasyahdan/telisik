<?php

namespace App\Models;

use App\Enums\CustomFieldType;
use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['key', 'label', 'type', 'options', 'is_required', 'position'])]
class CustomField extends Model
{
    use Auditable;

    protected $attributes = [
        'options' => '[]',
        'is_required' => false,
        'position' => 0,
    ];

    protected function casts(): array
    {
        return [
            'type' => CustomFieldType::class,
            'options' => 'array',
            'is_required' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
