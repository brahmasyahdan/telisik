<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\ExternalLinkMode;
use App\Enums\ExternalSyncState;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Tautan antara entitas lokal (bug) dan issue di tracker eksternal, beserta status sinkronisasinya.
 */
class ExternalIssueLink extends Model implements BelongsToProject
{
    protected $attributes = [
        'external_key' => null,
        'external_id' => null,
        'external_url' => null,
        'external_status' => null,
        'sync_state' => 'pending',
        'include_attachments' => true,
        'meta' => '{}',
        'last_error' => null,
        'attempts' => 0,
        'created_by' => null,
        'last_synced_at' => null,
    ];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'mode' => ExternalLinkMode::class,
            'sync_state' => ExternalSyncState::class,
            'include_attachments' => 'boolean',
            'meta' => 'array',
            'attempts' => 'integer',
            'last_synced_at' => 'datetime',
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

    /**
     * Koneksi tracker (bukan `connection()` agar tidak bentrok dengan koneksi database Eloquent).
     */
    public function tracker(): BelongsTo
    {
        return $this->belongsTo(IssueTrackerConnection::class, 'issue_tracker_connection_id');
    }

    public function linkable(): MorphTo
    {
        return $this->morphTo();
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by')->withTrashed();
    }

    public function metaValue(string $key, mixed $default = null): mixed
    {
        return ($this->meta ?? [])[$key] ?? $default;
    }

    public function putMeta(string $key, mixed $value): void
    {
        $meta = $this->meta ?? [];
        $meta[$key] = $value;
        $this->meta = $meta;
    }
}
