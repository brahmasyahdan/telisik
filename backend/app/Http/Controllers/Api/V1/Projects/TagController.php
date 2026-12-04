<?php

namespace App\Http\Controllers\Api\V1\Projects;

use App\Http\Controllers\Controller;
use App\Http\Requests\Projects\TagRequest;
use App\Http\Resources\TagResource;
use App\Models\Project;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * @group Project
 */
class TagController extends Controller
{
    /**
     * Daftar tag project.
     */
    public function index(Project $project): AnonymousResourceCollection
    {
        Gate::authorize('view', $project);

        return TagResource::collection($project->tags()->orderBy('name')->get());
    }

    /**
     * Buat tag (Developer+).
     */
    public function store(TagRequest $request, Project $project): JsonResponse
    {
        Gate::authorize('design', $project);

        $tag = $project->tags()->create($request->validated());

        return (new TagResource($tag))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Ubah nama tag (Developer+).
     */
    public function update(TagRequest $request, Tag $tag): TagResource
    {
        Gate::authorize('design', $tag->project);

        $tag->update($request->validated());

        return new TagResource($tag);
    }

    /**
     * Hapus tag (Developer+). Relasi ke test case/run/session ikut terhapus.
     */
    public function destroy(Tag $tag): Response
    {
        Gate::authorize('design', $tag->project);

        $tag->delete();

        return response()->noContent();
    }
}
