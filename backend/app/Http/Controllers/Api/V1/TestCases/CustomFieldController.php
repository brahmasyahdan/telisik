<?php

namespace App\Http\Controllers\Api\V1\TestCases;

use App\Http\Controllers\Controller;
use App\Http\Requests\TestCases\CustomFieldRequest;
use App\Http\Resources\CustomFieldResource;
use App\Models\CustomField;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * @group Template & Custom Field
 */
class CustomFieldController extends Controller
{
    /**
     * Daftar custom field project.
     */
    public function index(Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);

        return CustomFieldResource::collection($project->customFields()->orderBy('position')->orderBy('id')->get());
    }

    /**
     * Buat custom field (Developer+). `key` dibuat otomatis dari `label` bila kosong; `key` & `type` tidak dapat diubah.
     */
    public function store(CustomFieldRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('design', $project);

        $field = $project->customFields()->create($request->validated());

        return (new CustomFieldResource($field))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Ubah label, opsi, wajib/tidak, atau posisi (Developer+).
     */
    public function update(CustomFieldRequest $request, CustomField $customField): CustomFieldResource
    {
        $this->authorizeProject('design', $customField->project);

        $customField->update($request->validated());

        return new CustomFieldResource($customField);
    }

    /**
     * Hapus custom field (Developer+). Field dilepas dari semua template; nilai lama di test case diabaikan.
     */
    public function destroy(CustomField $customField): Response
    {
        $this->authorizeProject('design', $customField->project);

        $customField->delete();

        return response()->noContent();
    }
}
