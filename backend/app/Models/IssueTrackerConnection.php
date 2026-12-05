<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\IssueTrackerType;
use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * Koneksi issue tracker per project (saat ini Jira Cloud). API token & webhook secret
 * disimpan terenkripsi dan tidak pernah dikirim ke frontend.
 */
#[Fillable([
    'is_enabled', 'base_url', 'email', 'api_token', 'project_key', 'issue_type',
    'severity_priority_map', 'status_map',
])]
#[Hidden(['api_token', 'webhook_secret'])]
class IssueTrackerConnection extends Model implements BelongsToProject
{
    use Auditable;

    protected $attributes = [
        'is_enabled' => false,
        'base_url' => null,
        'email' => null,
        'api_token' => null,
        'project_key' => null,
        'issue_type' => null,
        'severity_priority_map' => '{}',
        'status_map' => '[]',
        'webhook_secret' => null,
        'last_polled_at' => null,
        'last_error' => null,
        'last_error_at' => null,
    ];

    protected function casts(): array
    {
        return [
            'provider' => IssueTrackerType::class,
            'is_enabled' => 'boolean',
            'api_token' => 'encrypted',
            'webhook_secret' => 'encrypted',
            'severity_priority_map' => 'array',
            'status_map' => 'array',
            'last_polled_at' => 'datetime',
            'last_error_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (IssueTrackerConnection $connection) {
            $connection->webhook_secret ??= static::newWebhookSecret();
        });
    }

    public static function newWebhookSecret(): string
    {
        return Str::random(48);
    }

    /**
     * Koneksi baru (belum disimpan) dengan mapping bawaan.
     */
    public static function makeDefault(Project $project, IssueTrackerType $provider = IssueTrackerType::Jira): self
    {
        $connection = new self([
            'severity_priority_map' => self::defaultSeverityPriorityMap(),
            'status_map' => self::defaultStatusMap(),
            'issue_type' => 'Bug',
        ]);
        $connection->provider = $provider;
        $connection->project_id = $project->id;
        $connection->setRelation('project', $project);

        return $connection;
    }

    /**
     * Prioritas bawaan Jira Cloud.
     *
     * @return array<string, string>
     */
    public static function defaultSeverityPriorityMap(): array
    {
        return [
            BugSeverity::Critical->value => 'Highest',
            BugSeverity::Major->value => 'High',
            BugSeverity::Minor->value => 'Medium',
            BugSeverity::Trivial->value => 'Low',
        ];
    }

    /**
     * Status bawaan workflow Jira Cloud.
     *
     * @return list<array{external: string, status: string}>
     */
    public static function defaultStatusMap(): array
    {
        return [
            ['external' => 'To Do', 'status' => BugStatus::Open->value],
            ['external' => 'In Progress', 'status' => BugStatus::InProgress->value],
            ['external' => 'Done', 'status' => BugStatus::Resolved->value],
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

    public function links(): HasMany
    {
        return $this->hasMany(ExternalIssueLink::class);
    }

    /**
     * Semua field wajib terisi (siap dipakai mengirim bug).
     */
    public function isConfigured(): bool
    {
        return filled($this->base_url) && filled($this->email) && filled($this->api_token)
            && filled($this->project_key) && filled($this->issue_type);
    }

    public function isUsable(): bool
    {
        return $this->is_enabled && $this->isConfigured();
    }

    public function priorityFor(BugSeverity $severity): ?string
    {
        $value = ($this->severity_priority_map ?? [])[$severity->value] ?? null;

        return filled($value) ? (string) $value : null;
    }

    /**
     * Status lokal untuk status eksternal (pencocokan nama tanpa beda huruf besar/kecil).
     */
    public function localStatusFor(?string $externalStatus): ?BugStatus
    {
        if (blank($externalStatus)) {
            return null;
        }
        foreach ($this->status_map ?? [] as $row) {
            if (mb_strtolower(trim((string) ($row['external'] ?? ''))) === mb_strtolower(trim($externalStatus))) {
                return BugStatus::tryFrom((string) ($row['status'] ?? ''));
            }
        }

        return null;
    }

    public function browseUrl(string $key): string
    {
        return rtrim((string) $this->base_url, '/').'/browse/'.rawurlencode($key);
    }

    public function recordError(?string $message): void
    {
        $this->forceFill([
            'last_error' => $message === null ? null : Str::limit($message, 2000),
            'last_error_at' => $message === null ? null : now(),
        ])->saveQuietly();
    }
}
