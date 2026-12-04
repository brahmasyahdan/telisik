<?php

namespace App\Http\Controllers\Api\V1\TestCases;

use App\Http\Controllers\Controller;
use App\Http\Requests\TestCases\CaseTemplateRequest;
use App\Http\Resources\CaseTemplateResource;
use App\Models\CaseTemplate;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * @group Template & Custom Field
 */
class CaseTemplateController extends Controller
{
    /**
     * Daftar template test case beserta field-nya.
     */
    public function index(Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);

        return CaseTemplateResource::collection(
            $project->caseTemplates()->with('fields')->withCount('testCases')->orderByDesc('is_default')->orderBy('name')->get()
        );
    }

    /**
     * Buat template (Developer+). `field_ids` berurutan menentukan urutan field di form.
     */
    public function store(CaseTemplateRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('design', $project);

        $template = DB::transaction(function () use ($request, $project) {
            $template = new CaseTemplate($request->safe()->except('field_ids', 'is_default'));
            $template->project_id = $project->id;
            $template->save();
            $this->applyDefault($template, $request->boolean('is_default'));
            $this->syncFields($template, $request->validated('field_ids', []));

            return $template;
        });

        return (new CaseTemplateResource($template->load('fields')->loadCount('testCases')))
            ->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Ubah template (Developer+).
     */
    public function update(CaseTemplateRequest $request, CaseTemplate $caseTemplate): CaseTemplateResource
    {
        $this->authorizeProject('design', $caseTemplate->project);

        DB::transaction(function () use ($request, $caseTemplate) {
            $caseTemplate->update($request->safe()->except('field_ids', 'is_default'));
            if ($request->has('is_default')) {
                $this->applyDefault($caseTemplate, $request->boolean('is_default'));
            }
            if ($request->has('field_ids')) {
                $this->syncFields($caseTemplate, $request->validated('field_ids', []));
            }
        });

        return new CaseTemplateResource($caseTemplate->load('fields')->loadCount('testCases'));
    }

    /**
     * Hapus template (Developer+). Test case yang memakainya menjadi tanpa template.
     */
    public function destroy(CaseTemplate $caseTemplate): Response
    {
        $this->authorizeProject('design', $caseTemplate->project);

        $caseTemplate->delete();

        return response()->noContent();
    }

    private function applyDefault(CaseTemplate $template, bool $isDefault): void
    {
        if ($isDefault) {
            CaseTemplate::where('project_id', $template->project_id)->whereKeyNot($template->id)
                ->where('is_default', true)->update(['is_default' => false]);
        }
        $template->update(['is_default' => $isDefault]);
    }

    /**
     * @param  list<int>  $fieldIds
     */
    private function syncFields(CaseTemplate $template, array $fieldIds): void
    {
        $template->fields()->sync(
            collect($fieldIds)->values()->mapWithKeys(fn ($id, $i) => [$id => ['position' => $i + 1]])->all()
        );
    }
}
