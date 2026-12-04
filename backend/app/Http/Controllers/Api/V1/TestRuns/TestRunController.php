<?php

namespace App\Http\Controllers\Api\V1\TestRuns;

use App\Enums\TestRunStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\TestRuns\TestRunRequest;
use App\Http\Resources\TestRunResource;
use App\Models\Project;
use App\Models\TestRun;
use App\Services\TestRunExport;
use App\Services\TestRunService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @group Test Run
 */
class TestRunController extends Controller
{
    public function __construct(private readonly TestRunService $runs) {}

    /**
     * Daftar test run project (terbaru dulu) beserta progres.
     *
     * @queryParam q string Cari nama run.
     * @queryParam status[] string Filter status run.
     * @queryParam per_page integer Maks 100.
     */
    public function index(Request $request, Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);
        $request->validate([
            'q' => ['nullable', 'string', 'max:200'],
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::enum(TestRunStatus::class)],
        ]);

        $runs = $project->testRuns()
            ->when($request->filled('q'), fn ($q) => $q->whereLike('name', '%'.addcslashes($request->string('q')->value(), '%_\\').'%'))
            ->when($request->filled('status'), fn ($q) => $q->whereIn('status', (array) $request->input('status')))
            ->withStatusCounts()
            ->with(['tags', 'creator'])
            ->latest('updated_at')->latest('id')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return TestRunResource::collection($runs);
    }

    /**
     * Buat test run (Reporter+). Boleh langsung mengisi `case_ids`.
     */
    public function store(TestRunRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('report', $project);

        $run = $this->runs->create($project, $request->validated(), $request->user());

        return (new TestRunResource($run->load(['tags', 'creator'])))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Detail test run.
     */
    public function show(TestRun $run): TestRunResource
    {
        $this->authorizeProject('view', $run);

        return new TestRunResource($run->load(['tags', 'creator']));
    }

    /**
     * Ubah test run (Reporter+). Status `done`/`closed` mengisi `completed_at`.
     */
    public function update(TestRunRequest $request, TestRun $run): TestRunResource
    {
        $this->authorizeProject('report', $run);

        $this->runs->update($run, $request->validated());

        return new TestRunResource($run->load(['tags', 'creator']));
    }

    /**
     * Hapus test run (Reporter+).
     */
    public function destroy(TestRun $run): Response
    {
        $this->authorizeProject('report', $run);

        $run->delete();

        return response()->noContent();
    }

    /**
     * Progres run: jumlah per status, tingkat lulus.
     *
     * @response {"total": 10, "executed": 6, "pass_rate": 83.3, "counts": {"untested": 4, "passed": 5, "failed": 1, "blocked": 0, "retest": 0, "skipped": 0}}
     */
    public function progress(TestRun $run): JsonResponse
    {
        $this->authorizeProject('view', $run);

        return response()->json(TestRunResource::progress($run));
    }

    /**
     * Export hasil run.
     *
     * @queryParam format string `csv` (default), `json`, atau `junit` (XML). Example: junit
     */
    public function export(Request $request, TestRun $run, TestRunExport $export): StreamedResponse
    {
        $this->authorizeProject('view', $run);
        $format = $request->validate(['format' => ['nullable', 'in:csv,json,junit']])['format'] ?? 'csv';
        $filename = (Str::slug($run->name) ?: 'test-run').'.'.($format === 'junit' ? 'xml' : $format);
        $contentType = ['csv' => 'text/csv; charset=UTF-8', 'json' => 'application/json', 'junit' => 'application/xml'][$format];

        return response()->streamDownload(function () use ($export, $run, $format) {
            $out = fopen('php://output', 'w');
            $export->write($run, $format, $out);
            fclose($out);
        }, $filename, ['Content-Type' => $contentType]);
    }
}
