<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\SessionStatus;
use App\Models\Concerns\Auditable;
use Carbon\CarbonInterface;
use Database\Factories\ExploratorySessionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Sesi exploratory testing: charter (misi), area yang diuji, timebox, dan timer yang bisa dijeda.
 *
 * Waktu berjalan = elapsed_seconds (akumulasi sebelum jeda terakhir) + lama sejak timer_resumed_at
 * bila timer sedang berjalan.
 */
#[Fillable(['title', 'charter', 'areas', 'timebox_minutes'])]
#[Hidden(['search_vector'])]
class ExploratorySession extends Model implements BelongsToProject
{
    /** @use HasFactory<ExploratorySessionFactory> */
    use Auditable, HasFactory, SoftDeletes;

    /** @var list<string> */
    protected array $auditExclude = ['search_vector', 'elapsed_seconds', 'timer_resumed_at'];

    protected $attributes = [
        'areas' => null,
        'timebox_minutes' => 60,
        'status' => 'planned',
        'started_at' => null,
        'completed_at' => null,
        'elapsed_seconds' => 0,
        'timer_resumed_at' => null,
        'created_by' => null,
    ];

    protected function casts(): array
    {
        return [
            'status' => SessionStatus::class,
            'timebox_minutes' => 'integer',
            'elapsed_seconds' => 'integer',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'timer_resumed_at' => 'datetime',
        ];
    }

    public function owningProject(): Project
    {
        return $this->project;
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by')->withTrashed();
    }

    public function testers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'exploratory_session_testers')
            ->withPivot('joined_at')
            ->orderByPivot('joined_at')
            ->withTrashed();
    }

    public function entries(): HasMany
    {
        return $this->hasMany(ExploratorySessionEntry::class);
    }

    /** Bug yang dibuat dari catatan sesi ini. */
    public function bugs(): HasManyThrough
    {
        return $this->hasManyThrough(Bug::class, ExploratorySessionEntry::class, 'exploratory_session_id', 'exploratory_session_entry_id');
    }

    public function tags(): MorphToMany
    {
        return $this->morphToMany(Tag::class, 'taggable')->orderBy('name');
    }

    public function isRunning(): bool
    {
        return $this->status === SessionStatus::InProgress && $this->timer_resumed_at !== null;
    }

    /**
     * Detik yang sudah berjalan pada waktu tertentu (default sekarang).
     */
    public function elapsedSecondsAt(?CarbonInterface $now = null): int
    {
        $elapsed = $this->elapsed_seconds;
        if ($this->isRunning()) {
            $elapsed += (int) max(0, $this->timer_resumed_at->diffInSeconds($now ?? now(), true));
        }

        return $elapsed;
    }
}
