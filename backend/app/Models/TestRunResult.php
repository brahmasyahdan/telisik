<?php

namespace App\Models;

use App\Enums\RunCaseStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Satu kali eksekusi run case (riwayat; tidak pernah diubah setelah dibuat).
 */
#[Fillable(['status', 'executed_at', 'duration_seconds', 'note'])]
#[Hidden(['search_vector'])]
class TestRunResult extends Model
{
    protected $attributes = [
        'duration_seconds' => null,
        'note' => null,
    ];

    protected function casts(): array
    {
        return [
            'status' => RunCaseStatus::class,
            'executed_at' => 'datetime',
            'duration_seconds' => 'integer',
        ];
    }

    public function runCase(): BelongsTo
    {
        return $this->belongsTo(TestRunCase::class, 'test_run_case_id');
    }

    public function executor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'executed_by')->withTrashed();
    }
}
