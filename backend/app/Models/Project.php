<?php

namespace App\Models;

use App\Enums\ProjectRole;
use App\Models\Concerns\Auditable;
use App\Support\PublicBugCache;
use Database\Factories\ProjectFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

#[Fillable(['name', 'description', 'is_public', 'public_bugs_enabled', 'public_bugs_noindex', 'settings'])]
class Project extends Model
{
    /** @use HasFactory<ProjectFactory> */
    use Auditable, HasFactory, SoftDeletes;

    protected $attributes = [
        'description' => null,
        'is_public' => false,
        'public_bugs_enabled' => false,
        'public_bugs_noindex' => true,
        'settings' => '{}',
    ];

    /**
     * Cache peran per user dalam satu request.
     *
     * @var array<int, ProjectRole|null>
     */
    protected array $roleCache = [];

    protected static function booted(): void
    {
        static::creating(function (Project $project) {
            if (blank($project->slug)) {
                $project->slug = static::uniqueSlug($project->name);
            }
        });

        static::saved(fn (Project $project) => PublicBugCache::bump($project->id));

        // Pemilik selalu menjadi anggota dengan peran Manager.
        static::created(function (Project $project) {
            $project->members()->create([
                'user_id' => $project->owner_id,
                'role' => ProjectRole::Manager,
            ]);
        });
    }

    protected function casts(): array
    {
        return [
            'is_public' => 'boolean',
            'public_bugs_enabled' => 'boolean',
            'public_bugs_noindex' => 'boolean',
            'settings' => 'array',
        ];
    }

    public static function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'project';
        $base = Str::limit($base, 100, '');
        $slug = $base;
        $i = 2;

        while (static::withTrashed()->where('slug', $slug)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }

    public function auditProjectId(): ?int
    {
        return $this->getKey();
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id')->withTrashed();
    }

    public function members(): HasMany
    {
        return $this->hasMany(ProjectMember::class);
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'project_members')->withPivot('role')->withTimestamps();
    }

    public function tags(): HasMany
    {
        return $this->hasMany(Tag::class);
    }

    public function folders(): HasMany
    {
        return $this->hasMany(Folder::class);
    }

    public function testCases(): HasMany
    {
        return $this->hasMany(TestCase::class);
    }

    public function customFields(): HasMany
    {
        return $this->hasMany(CustomField::class)->orderBy('position')->orderBy('id');
    }

    public function testRuns(): HasMany
    {
        return $this->hasMany(TestRun::class);
    }

    public function bugs(): HasMany
    {
        return $this->hasMany(Bug::class);
    }

    public function exploratorySessions(): HasMany
    {
        return $this->hasMany(ExploratorySession::class);
    }

    /**
     * @return HasMany<SavedReport, $this>
     */
    public function savedReports(): HasMany
    {
        return $this->hasMany(SavedReport::class);
    }

    /** Pengaturan project yang dikenal beserta nilai bawaannya (disimpan di kolom JSON `settings`). */
    public const SETTING_DEFAULTS = [
        'auto_create_bugs_on_fail' => false,
    ];

    /**
     * Pengaturan project lengkap (nilai bawaan + yang tersimpan).
     *
     * @return array<string, mixed>
     */
    public function resolvedSettings(): array
    {
        return array_merge(self::SETTING_DEFAULTS, array_intersect_key((array) $this->settings, self::SETTING_DEFAULTS));
    }

    /** Bug dibuat otomatis saat run case ditandai Failed dan belum punya bug. */
    public function autoCreatesBugsOnFail(): bool
    {
        return (bool) $this->resolvedSettings()['auto_create_bugs_on_fail'];
    }

    public function issueTrackerConnections(): HasMany
    {
        return $this->hasMany(IssueTrackerConnection::class);
    }

    public function caseTemplates(): HasMany
    {
        return $this->hasMany(CaseTemplate::class);
    }

    public function isOwnedBy(User $user): bool
    {
        return $this->owner_id === $user->id;
    }

    public function roleOf(User $user): ?ProjectRole
    {
        if (! array_key_exists($user->id, $this->roleCache)) {
            $role = $this->relationLoaded('members')
                ? $this->members->firstWhere('user_id', $user->id)?->role
                : $this->members()->where('user_id', $user->id)->value('role');

            $this->roleCache[$user->id] = $role instanceof ProjectRole ? $role : ($role ? ProjectRole::from($role) : null);
        }

        return $this->roleCache[$user->id];
    }

    public function forgetRoleCache(): void
    {
        $this->roleCache = [];
    }

    /**
     * Apakah user memiliki minimal peran tertentu (owner dianggap Manager).
     */
    public function userHasRole(User $user, ProjectRole $minimum): bool
    {
        if ($this->isOwnedBy($user)) {
            return true;
        }

        return (bool) $this->roleOf($user)?->atLeast($minimum);
    }

    public function isVisibleTo(User $user): bool
    {
        return $user->isAdmin() || $this->is_public || $this->isOwnedBy($user) || $this->roleOf($user) !== null;
    }

    /**
     * Project yang boleh dilihat user: miliknya, tempat ia menjadi anggota, atau publik.
     */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->isAdmin()) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($user) {
            $q->where('is_public', true)
                ->orWhere('owner_id', $user->id)
                ->orWhereHas('members', fn (Builder $m) => $m->where('user_id', $user->id));
        });
    }

    /**
     * Project tempat user menjadi pemilik atau anggota.
     */
    public function scopeMemberOf(Builder $query, User $user): Builder
    {
        return $query->where(function (Builder $q) use ($user) {
            $q->where('owner_id', $user->id)
                ->orWhereHas('members', fn (Builder $m) => $m->where('user_id', $user->id));
        });
    }
}
