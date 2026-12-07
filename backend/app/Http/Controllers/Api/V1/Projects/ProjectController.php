<?php

namespace App\Http\Controllers\Api\V1\Projects;

use App\Http\Controllers\Controller;
use App\Http\Requests\Projects\StoreProjectRequest;
use App\Http\Requests\Projects\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * @group Project
 */
class ProjectController extends Controller
{
    /**
     * Daftar project yang dapat dilihat.
     *
     * @queryParam scope string `mine` = hanya project tempat saya anggota/pemilik, `all` = termasuk project publik. Example: all
     * @queryParam q string Cari nama project. Example: web
     * @queryParam per_page integer Maks 100. Example: 20
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $projects = Project::query()
            ->when($request->query('scope') === 'mine', fn ($q) => $q->memberOf($user), fn ($q) => $q->visibleTo($user))
            ->when($request->filled('q'), fn ($q) => $q->whereLike('name', '%'.addcslashes($request->string('q')->value(), '%_\\').'%'))
            ->with(['owner', 'members' => fn ($q) => $q->where('user_id', $user->id)])
            ->withCount('members')
            ->latest('updated_at')
            ->paginate(min($request->integer('per_page', 50), 100));

        return ProjectResource::collection($projects);
    }

    /**
     * Buat project. Pembuat menjadi pemilik sekaligus Manager.
     */
    public function store(StoreProjectRequest $request): JsonResponse
    {
        $project = DB::transaction(function () use ($request) {
            $project = new Project($request->validated());
            $project->owner_id = $request->user()->id;
            $project->save();

            return $project;
        });

        return (new ProjectResource($project->load('owner')->loadCount('members')))
            ->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Detail project.
     */
    public function show(Project $project): ProjectResource
    {
        Gate::authorize('view', $project);

        return new ProjectResource($project->load('owner')->loadCount('members'));
    }

    /**
     * Ubah project (Manager+).
     */
    public function update(UpdateProjectRequest $request, Project $project): ProjectResource
    {
        Gate::authorize('update', $project);

        $data = $request->validated();
        // Pengaturan digabung dengan yang tersimpan: kunci yang tidak dikirim tidak berubah.
        if (array_key_exists('settings', $data)) {
            $data['settings'] = array_merge($project->resolvedSettings(), $data['settings']);
        }
        $project->update($data);

        return new ProjectResource($project->load('owner')->loadCount('members'));
    }

    /**
     * Hapus project (soft delete, hanya pemilik/admin).
     */
    public function destroy(Project $project): Response
    {
        Gate::authorize('delete', $project);

        $project->delete();

        return response()->noContent();
    }
}
