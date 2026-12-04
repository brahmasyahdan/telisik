<?php

namespace App\Policies;

use App\Enums\ProjectRole;
use App\Models\Project;
use App\Models\User;

/**
 * Hak akses per project. Admin global sudah lolos lewat Gate::before.
 *
 * Kemampuan berjenjang:
 * - view            : anggota, pemilik, atau project publik
 * - report          : Reporter+ (eksekusi run, komentar, lampiran bukti, bug)
 * - design          : Developer+ (folder, test case, tag)
 * - manage          : Manager+ (anggota, assign, pengaturan project)
 * - delete          : pemilik
 */
class ProjectPolicy
{
    public function view(User $user, Project $project): bool
    {
        return $project->isVisibleTo($user);
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Project $project): bool
    {
        return $project->userHasRole($user, ProjectRole::Manager);
    }

    public function delete(User $user, Project $project): bool
    {
        return $project->isOwnedBy($user);
    }

    public function report(User $user, Project $project): bool
    {
        return $project->userHasRole($user, ProjectRole::Reporter);
    }

    public function design(User $user, Project $project): bool
    {
        return $project->userHasRole($user, ProjectRole::Developer);
    }

    public function manage(User $user, Project $project): bool
    {
        return $project->userHasRole($user, ProjectRole::Manager);
    }
}
