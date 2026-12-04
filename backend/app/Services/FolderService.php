<?php

namespace App\Services;

use App\Models\Folder;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class FolderService
{
    public function __construct(private readonly TestCaseService $cases) {}

    /**
     * Duplikasi folder beserta subfolder dan test case di dalamnya (tanpa lampiran).
     */
    public function duplicate(Folder $source, ?User $user, string $nameSuffix = ' (copy)'): Folder
    {
        return DB::transaction(function () use ($source, $user, $nameSuffix) {
            $copy = $this->copyTree($source, $source->parent_id, $user);
            $copy->name = mb_substr($source->name.$nameSuffix, 0, 255);
            $copy->position = Folder::nextPosition($source->project_id, $source->parent_id);
            $copy->save();

            return $copy;
        });
    }

    private function copyTree(Folder $source, ?int $parentId, ?User $user): Folder
    {
        $copy = $source->replicate();
        $copy->parent_id = $parentId;
        $copy->save();

        foreach ($source->testCases()->orderBy('id')->get() as $case) {
            $this->cases->duplicate($case, $copy, $user, withAttachments: false);
        }
        foreach ($source->children()->get() as $child) {
            $this->copyTree($child, $copy->id, $user);
        }

        return $copy;
    }

    /**
     * Apakah $candidate adalah folder ini sendiri atau turunannya (mencegah siklus saat memindah).
     */
    public function isSelfOrDescendant(Folder $folder, int $candidateId): bool
    {
        return in_array($candidateId, $folder->descendantIdsWithSelf(), true);
    }
}
