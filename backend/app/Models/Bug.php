<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\TestCasePriority;
use App\Models\Concerns\Auditable;
use App\Support\PublicBugCache;
use Database\Factories\BugFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

#[Fillable([
    'title', 'description', 'steps_to_reproduce', 'expected_result', 'actual_result',
    'severity', 'priority', 'status', 'environment', 'assignee_id', 'folder_id', 'test_case_id',
    'is_public', 'public_summary',
])]
#[Hidden(['search_vector'])]
class Bug extends Model implements BelongsToProject
{
    /** @use HasFactory<BugFactory> */
    use Auditable, HasFactory, SoftDeletes;

    /** @var list<string> */
    protected array $auditExclude = ['search_vector'];

    protected $attributes = [
        'description' => null,
        'steps_to_reproduce' => null,
        'expected_result' => null,
        'actual_result' => null,
        'severity' => 'major',
        'priority' => 'medium',
        'status' => 'open',
        'environment' => null,
        'reporter_id' => null,
        'assignee_id' => null,
        'folder_id' => null,
        'test_case_id' => null,
        'test_run_case_id' => null,
        'exploratory_session_entry_id' => null,
        'is_public' => false,
        'public_summary' => null,
        'resolved_at' => null,
        'closed_at' => null,
    ];

    protected function casts(): array
    {
        return [
            'severity' => BugSeverity::class,
            'priority' => TestCasePriority::class,
            'status' => BugStatus::class,
            'is_public' => 'boolean',
            'resolved_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Bug $bug) {
            if (! array_key_exists('number', $bug->getAttributes())) {
                $bug->number = static::nextNumber($bug->project_id);
            }
        });

        // halaman publik di-cache; setiap perubahan bug membuat cache project kedaluwarsa
        static::saved(fn (Bug $bug) => PublicBugCache::bump($bug->project_id));
        static::deleted(fn (Bug $bug) => PublicBugCache::bump($bug->project_id));
        static::restored(fn (Bug $bug) => PublicBugCache::bump($bug->project_id));

        // resolved_at / closed_at mengikuti status (dipakai laporan "waktu sampai resolved")
        static::saving(function (Bug $bug) {
            if (! $bug->isDirty('status')) {
                return;
            }
            switch ($bug->status) {
                case BugStatus::Resolved:
                    $bug->resolved_at ??= now();
                    $bug->closed_at = null;
                    break;
                case BugStatus::Closed:
                    $bug->resolved_at ??= now();
                    $bug->closed_at ??= now();
                    break;
                default:
                    $bug->resolved_at = null;
                    $bug->closed_at = null;
            }
        });
    }

    /**
     * Nomor bug berikutnya di project. Panggil di dalam transaksi: baris project dikunci
     * agar dua bug yang dibuat bersamaan tidak mendapat nomor sama.
     */
    public static function nextNumber(int $projectId): int
    {
        DB::table('projects')->where('id', $projectId)->lockForUpdate()->value('id');

        return (int) static::withTrashed()->where('project_id', $projectId)->max('number') + 1;
    }

    public function owningProject(): Project
    {
        return $this->project;
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id')->withTrashed();
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id')->withTrashed();
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(Folder::class);
    }

    public function testCase(): BelongsTo
    {
        return $this->belongsTo(TestCase::class)->withTrashed();
    }

    /** Run case asal bug (tempat bug pertama kali dilaporkan). */
    public function runCase(): BelongsTo
    {
        return $this->belongsTo(TestRunCase::class, 'test_run_case_id');
    }

    /** Catatan sesi exploratory tempat bug ini ditemukan. */
    public function sessionEntry(): BelongsTo
    {
        return $this->belongsTo(ExploratorySessionEntry::class, 'exploratory_session_entry_id')->withTrashed();
    }

    /** Semua run case yang gagal karena bug ini (termasuk asalnya). */
    public function runCases(): BelongsToMany
    {
        return $this->belongsToMany(TestRunCase::class, 'bug_run_case')
            ->withPivot('linked_by')
            ->withTimestamps();
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->latest('id');
    }

    public function comments(): MorphMany
    {
        return $this->morphMany(Comment::class, 'commentable');
    }

    public function externalLinks(): MorphMany
    {
        return $this->morphMany(ExternalIssueLink::class, 'linkable')->latest('id');
    }

    public function isActive(): bool
    {
        return in_array($this->status, BugStatus::active(), true);
    }
}
