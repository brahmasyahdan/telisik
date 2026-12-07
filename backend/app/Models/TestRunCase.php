<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\RunCaseStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Test case di dalam sebuah test run (status terakhir + assignee).
 * Riwayat eksekusi ada di test_run_results.
 */
class TestRunCase extends Model implements BelongsToProject
{
    protected $guarded = ['id'];

    protected $attributes = [
        'parameters' => '{}',
        'status' => 'untested',
        'dataset_row_id' => null,
        'assignee_id' => null,
    ];

    protected function casts(): array
    {
        return [
            'status' => RunCaseStatus::class,
            'parameters' => 'array',
            'last_executed_at' => 'datetime',
        ];
    }

    /**
     * Run case dari run yang sudah dihapus tidak dapat diakses.
     */
    public function resolveRouteBinding($value, $field = null): ?Model
    {
        return $this->where($field ?? $this->getRouteKeyName(), $value)->whereHas('run')->first();
    }

    public function owningProject(): Project
    {
        return $this->run->project;
    }

    public function run(): BelongsTo
    {
        return $this->belongsTo(TestRun::class, 'test_run_id');
    }

    public function testCase(): BelongsTo
    {
        return $this->belongsTo(TestCase::class)->withTrashed();
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id')->withTrashed();
    }

    public function lastExecutor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'last_executed_by')->withTrashed();
    }

    public function results(): HasMany
    {
        return $this->hasMany(TestRunResult::class)->latest('executed_at')->latest('id');
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->latest('id');
    }

    /** Bug yang tertaut ke run case ini (dibuat dari sini atau ditautkan kemudian). */
    public function bugs(): BelongsToMany
    {
        return $this->belongsToMany(Bug::class, 'bug_run_case')
            ->withPivot('linked_by')
            ->withTimestamps();
    }

    public function comments(): MorphMany
    {
        return $this->morphMany(Comment::class, 'commentable');
    }
}
