<?php

namespace App\Http\Controllers\Api\V1\Projects;

use App\Http\Controllers\Controller;
use App\Http\Requests\Projects\StoreMemberRequest;
use App\Http\Requests\Projects\UpdateMemberRequest;
use App\Http\Resources\ProjectMemberResource;
use App\Http\Resources\UserResource;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * @group Project
 */
class ProjectMemberController extends Controller
{
    /**
     * Daftar anggota project (termasuk pemilik).
     */
    public function index(Project $project): AnonymousResourceCollection
    {
        Gate::authorize('view', $project);

        $members = $project->members()->with('user')->orderBy('id')->get()
            ->each(fn (ProjectMember $m) => $m->setRelation('project', $project));

        return ProjectMemberResource::collection($members);
    }

    /**
     * Tambah anggota (Manager+).
     */
    public function store(StoreMemberRequest $request, Project $project): JsonResponse
    {
        Gate::authorize('manage', $project);

        $member = $project->members()->create($request->validated());
        $member->setRelation('project', $project)->load('user');

        return (new ProjectMemberResource($member))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Ubah peran anggota (Manager+). Peran pemilik tidak bisa diubah.
     */
    public function update(UpdateMemberRequest $request, Project $project, ProjectMember $member): ProjectMemberResource
    {
        Gate::authorize('manage', $project);
        $this->guardOwner($project, $member);

        $member->update($request->validated());
        $member->setRelation('project', $project)->load('user');

        return new ProjectMemberResource($member);
    }

    /**
     * Keluarkan anggota (Manager+). Pemilik tidak bisa dikeluarkan.
     */
    public function destroy(Project $project, ProjectMember $member): Response
    {
        Gate::authorize('manage', $project);
        $this->guardOwner($project, $member);

        $member->delete();

        return response()->noContent();
    }

    /**
     * Cari user yang belum menjadi anggota (untuk dialog tambah anggota).
     *
     * @queryParam q string required Nama atau email (min. 2 karakter). Example: budi
     */
    public function candidates(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('manage', $project);

        $term = trim((string) $request->query('q', ''));

        $users = mb_strlen($term) < 2 ? collect() : User::query()
            ->whereNotIn('id', $project->members()->select('user_id'))
            ->where(function ($q) use ($term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->whereLike('name', $like)->orWhereLike('email', $like);
            })
            ->orderBy('name')
            ->limit(20)
            ->get();

        // Manager boleh melihat email kandidat untuk membedakan user bernama sama.
        return response()->json([
            'data' => $users->map(fn (User $u) => UserResource::self($u)->resolve($request))->values(),
        ]);
    }

    private function guardOwner(Project $project, ProjectMember $member): void
    {
        abort_unless($member->project_id === $project->id, Response::HTTP_NOT_FOUND);

        if ($member->user_id === $project->owner_id) {
            throw ValidationException::withMessages([
                'member' => [__('Pemilik project tidak dapat diubah atau dikeluarkan.')],
            ]);
        }
    }
}
