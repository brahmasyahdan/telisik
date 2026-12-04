<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @group Akun
 */
class MyProjectRolesController extends Controller
{
    /**
     * Peran saya di semua project (dipakai frontend untuk menampilkan/menyembunyikan aksi).
     */
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();

        $memberships = ProjectMember::query()
            ->where('user_id', $user->id)
            ->whereHas('project')
            ->get(['project_id', 'role'])
            ->keyBy('project_id');

        $owned = Project::where('owner_id', $user->id)->pluck('id');

        $roles = $memberships->keys()->merge($owned)->unique()->values()->map(fn (int $projectId) => [
            'project_id' => $projectId,
            'is_owner' => $owned->contains($projectId),
            'role' => $memberships->get($projectId)?->role->value,
        ]);

        return response()->json(['data' => $roles]);
    }
}
