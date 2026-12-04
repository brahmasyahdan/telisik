<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Models\Concerns\Auditable;
use Database\Factories\FolderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

#[Fillable(['name', 'description', 'parent_id', 'position'])]
class Folder extends Model implements BelongsToProject
{
    /** @use HasFactory<FolderFactory> */
    use Auditable, HasFactory, SoftDeletes;

    protected $attributes = [
        'description' => null,
        'parent_id' => null,
        'position' => 0,
    ];

    protected static function booted(): void
    {
        // Soft delete berjenjang: subfolder dan test case ikut terhapus.
        static::deleting(function (Folder $folder) {
            if ($folder->isForceDeleting()) {
                return;
            }
            $folder->children()->get()->each->delete();
            $folder->testCases()->get()->each->delete();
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

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Folder::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Folder::class, 'parent_id')->orderBy('position')->orderBy('id');
    }

    public function testCases(): HasMany
    {
        return $this->hasMany(TestCase::class);
    }

    /**
     * Posisi berikutnya untuk folder baru di bawah parent tertentu.
     */
    public static function nextPosition(int $projectId, ?int $parentId): int
    {
        return (int) static::where('project_id', $projectId)->where('parent_id', $parentId)->max('position') + 1;
    }

    /**
     * ID folder ini beserta seluruh turunannya (rekursif, satu query).
     *
     * @return list<int>
     */
    public function descendantIdsWithSelf(): array
    {
        $rows = DB::select(<<<'SQL'
            WITH RECURSIVE tree AS (
                SELECT id FROM folders WHERE id = ? AND deleted_at IS NULL
                UNION ALL
                SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id WHERE f.deleted_at IS NULL
            )
            SELECT id FROM tree
        SQL, [$this->id]);

        return array_map(fn ($r) => (int) $r->id, $rows);
    }
}
