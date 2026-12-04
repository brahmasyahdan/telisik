<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\RunCaseStatus;
use App\Enums\TestRunSource;
use App\Enums\TestRunStatus;
use App\Models\Concerns\Auditable;
use Database\Factories\TestRunFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['name', 'description', 'status', 'due_date'])]
class TestRun extends Model implements BelongsToProject
{
    /** @use HasFactory<TestRunFactory> */
    use Auditable, HasFactory, SoftDeletes;

    protected $attributes = [
        'description' => null,
        'status' => 'new',
        'source' => 'manual',
        'due_date' => null,
    ];

    protected function casts(): array
    {
        return [
            'status' => TestRunStatus::class,
            'source' => TestRunSource::class,
            'due_date' => 'date',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (TestRun $run) {
            if ($run->isDirty('status')) {
                if ($run->status !== TestRunStatus::New && ! $run->started_at) {
                    $run->started_at = now();
                }
                $isFinished = in_array($run->status, [TestRunStatus::Done, TestRunStatus::Closed], true);
                $run->completed_at = $isFinished ? ($run->completed_at ?? now()) : null;
            }
        });
    }

    public function owningProject(): Project
    {
        return $this->project;
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function runCases(): HasMany
    {
        return $this->hasMany(TestRunCase::class);
    }

    public function tags(): MorphToMany
    {
        return $this->morphToMany(Tag::class, 'taggable')->orderBy('name');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by')->withTrashed();
    }

    /**
     * Muat jumlah run case per status sebagai kolom `<status>_count`.
     *
     * @param  Builder<TestRun>  $query
     * @return Builder<TestRun>
     */
    public function scopeWithStatusCounts(Builder $query): Builder
    {
        $counts = [];
        foreach (RunCaseStatus::values() as $status) {
            $counts["runCases as {$status}_count"] = fn (Builder $q) => $q->where('status', $status);
        }

        return $query->withCount($counts);
    }

    /**
     * Jumlah run case per status: ['untested' => 3, 'passed' => 2, ...] (semua status selalu ada).
     *
     * @return array<string, int>
     */
    public function statusCounts(): array
    {
        $counts = array_fill_keys(RunCaseStatus::values(), 0);
        $rows = $this->relationLoaded('runCases')
            ? $this->runCases->countBy(fn (TestRunCase $rc) => $rc->status->value)->all()
            : $this->runCases()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status')->all();

        foreach ($rows as $status => $total) {
            $counts[$status] = (int) $total;
        }

        return $counts;
    }

    /**
     * Ubah status run dari "new" ke "in_progress" ketika hasil pertama dicatat.
     */
    public function markStartedIfNew(): void
    {
        if ($this->status === TestRunStatus::New) {
            $this->update(['status' => TestRunStatus::InProgress]);
        }
    }
}
