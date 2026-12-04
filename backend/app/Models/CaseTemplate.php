<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'is_default'])]
class CaseTemplate extends Model
{
    use Auditable;

    protected $attributes = [
        'is_default' => false,
    ];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function fields(): BelongsToMany
    {
        return $this->belongsToMany(CustomField::class, 'case_template_fields')
            ->withPivot('position')
            ->orderByPivot('position');
    }

    public function testCases(): HasMany
    {
        return $this->hasMany(TestCase::class);
    }
}
