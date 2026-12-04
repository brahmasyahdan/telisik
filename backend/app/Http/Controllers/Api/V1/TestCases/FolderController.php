<?php

namespace App\Http\Controllers\Api\V1\TestCases;

use App\Http\Controllers\Controller;
use App\Http\Requests\TestCases\FolderRequest;
use App\Http\Resources\FolderResource;
use App\Models\Folder;
use App\Models\Project;
use App\Services\FolderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * @group Folder & Test Case
 */
class FolderController extends Controller
{
    public function __construct(private readonly FolderService $folders) {}

    /**
     * Daftar semua folder project (datar). Bangun tree di klien memakai `parent_id` & `position`.
     */
    public function index(Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);

        return FolderResource::collection(
            $project->folders()->withCount('testCases')->orderByRaw('parent_id NULLS FIRST')->orderBy('position')->orderBy('id')->get()
        );
    }

    /**
     * Buat folder (Developer+).
     */
    public function store(FolderRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('design', $project);

        $folder = new Folder($request->validated());
        $folder->project_id = $project->id;
        if (! $request->has('position')) {
            $folder->position = Folder::nextPosition($project->id, $folder->parent_id);
        }
        $folder->save();

        return (new FolderResource($folder->loadCount('testCases')))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Detail folder.
     */
    public function show(Folder $folder): FolderResource
    {
        $this->authorizeProject('view', $folder);

        return new FolderResource($folder->loadCount('testCases'));
    }

    /**
     * Ubah / pindah folder (Developer+). `parent_id` tidak boleh folder itu sendiri atau turunannya.
     */
    public function update(FolderRequest $request, Folder $folder): FolderResource
    {
        $this->authorizeProject('design', $folder);
        $data = $request->validated();

        if (isset($data['parent_id']) && $this->folders->isSelfOrDescendant($folder, (int) $data['parent_id'])) {
            throw ValidationException::withMessages(['parent_id' => __('telisik.folder_cycle')]);
        }
        if (array_key_exists('parent_id', $data) && $data['parent_id'] !== $folder->parent_id && ! isset($data['position'])) {
            $data['position'] = Folder::nextPosition($folder->project_id, $data['parent_id']);
        }

        $folder->update($data);

        return new FolderResource($folder->loadCount('testCases'));
    }

    /**
     * Hapus folder beserta subfolder & test case di dalamnya (Developer+).
     */
    public function destroy(Folder $folder): Response
    {
        $this->authorizeProject('design', $folder);

        $folder->delete();

        return response()->noContent();
    }

    /**
     * Duplikasi folder beserta subfolder & test case (tanpa lampiran) (Developer+).
     */
    public function duplicate(Request $request, Folder $folder): JsonResponse
    {
        $this->authorizeProject('design', $folder);

        $copy = $this->folders->duplicate($folder, $request->user(), ' ('.__('telisik.copy').')');

        return (new FolderResource($copy->loadCount('testCases')))->response()->setStatusCode(Response::HTTP_CREATED);
    }
}
