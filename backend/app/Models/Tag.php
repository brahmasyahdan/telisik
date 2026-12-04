<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

#[Fillable(['name'])]
class Tag extends Model
{
    use Auditable, HasFactory;

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function testCases(): MorphToMany
    {
        return $this->morphedByMany(TestCase::class, 'taggable');
    }

    public function scopeNamed(Builder $query, string $name): Builder
    {
        return $query->whereRaw('lower(name) = ?', [mb_strtolower(trim($name))]);
    }
}
