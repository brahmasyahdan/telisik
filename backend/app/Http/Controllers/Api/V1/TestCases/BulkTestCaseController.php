<?php

namespace App\Http\Controllers\Api\V1\TestCases;

use App\Http\Controllers\Controller;
use App\Http\Requests\TestCases\BulkTestCaseRequest;
use App\Models\Folder;
use App\Models\Project;
use App\Services\TestCaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @group Folder & Test Case
 */
class BulkTestCaseController extends Controller
{
    public function __construct(private readonly TestCaseService $cases) {}

    /**
     * Aksi massal test case (Developer+): `delete`, `duplicate` (ke `folder_id` atau folder asal), `move` (ke `folder_id`).
     *
     * @response {"action": "move", "affected": 3}
     */
    public function __invoke(BulkTestCaseRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('design', $project);
        $data = $request->validated();

        $cases = $project->testCases()->whereKey($data['ids'])->orderBy('id')->get();
        if ($cases->count() !== count($data['ids'])) {
            throw ValidationException::withMessages(['ids' => __('validation.exists', ['attribute' => 'ids'])]);
        }
        $target = isset($data['folder_id']) ? Folder::find($data['folder_id']) : null;
        $user = $request->user();

        DB::transaction(function () use ($data, $cases, $target, $user) {
            foreach ($cases as $case) {
                match ($data['action']) {
                    'delete' => $case->delete(),
                    'duplicate' => $this->cases->duplicate($case, $target, $user),
                    'move' => $case->forceFill(['folder_id' => $target->id, 'updated_by' => $user->id])->save(),
                };
            }
        });

        return response()->json(['action' => $data['action'], 'affected' => $cases->count()]);
    }
}
