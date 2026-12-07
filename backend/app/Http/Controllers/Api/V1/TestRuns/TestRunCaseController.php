<?php

namespace App\Http\Controllers\Api\V1\TestRuns;

use App\Enums\RunCaseStatus;
use App\Enums\TestCasePriority;
use App\Http\Controllers\Controller;
use App\Http\Requests\TestRuns\RecordResultRequest;
use App\Http\Resources\TestRunCaseResource;
use App\Http\Resources\TestRunResultResource;
use App\Models\Bug;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Models\TestRunResult;
use App\Models\User;
use App\Services\BugService;
use App\Services\TestRunService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * @group Test Run
 */
class TestRunCaseController extends Controller
{
    public function __construct(
        private readonly TestRunService $runs,
        private readonly BugService $bugs,
    ) {}

    /**
     * Daftar test case dalam run (status terakhir, assignee).
     *
     * @queryParam status[] string Filter status eksekusi.
     * @queryParam assignee_id integer Filter assignee; `0` = belum di-assign.
     * @queryParam folder_id integer Filter folder test case.
     * @queryParam priority[] string Filter prioritas test case.
     * @queryParam tag_ids[] integer Filter tag test case.
     * @queryParam q string Cari judul / external ID test case.
     */
    public function index(Request $request, TestRun $run): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $run);
        $request->validate([
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::enum(RunCaseStatus::class)],
            'priority' => ['nullable', 'array'],
            'priority.*' => [Rule::enum(TestCasePriority::class)],
            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer'],
            'assignee_id' => ['nullable', 'integer'],
            'folder_id' => ['nullable', 'integer'],
            'q' => ['nullable', 'string', 'max:200'],
        ]);

        $query = $run->runCases()
            ->when($request->filled('status'), fn ($q) => $q->whereIn('status', (array) $request->input('status')))
            ->when($request->has('assignee_id'), function ($q) use ($request) {
                $id = $request->integer('assignee_id');
                $id === 0 ? $q->whereNull('assignee_id') : $q->where('assignee_id', $id);
            })
            ->whereHas('testCase', function (Builder $q) use ($request) {
                $q->withTrashed()
                    ->when($request->filled('folder_id'), fn ($q) => $q->where('folder_id', $request->integer('folder_id')))
                    ->when($request->filled('priority'), fn ($q) => $q->whereIn('priority', (array) $request->input('priority')))
                    ->when($request->filled('tag_ids'), fn ($q) => $q->whereHas('tags', fn ($t) => $t->whereIn('tags.id', (array) $request->input('tag_ids'))))
                    ->when($request->filled('q'), function ($q) use ($request) {
                        $term = '%'.addcslashes($request->string('q')->trim()->value(), '%_\\').'%';
                        $q->where(fn ($w) => $w->whereLike('title', $term)->orWhereLike('external_id', $term));
                    });
            })
            ->with(['testCase.tags', 'assignee', 'lastExecutor'])
            ->withCount(['comments', 'bugs'])
            ->orderBy('id');

        return TestRunCaseResource::collection($query->paginate($this->perPage($request, 500, 5000)));
    }

    /**
     * Ganti isi run dengan daftar test case (Reporter+). Case baru = untested; case yang
     * dikeluarkan dihapus beserta riwayatnya.
     *
     * @response {"added": 3, "removed": 1}
     */
    public function sync(Request $request, TestRun $run): JsonResponse
    {
        $this->authorizeProject('report', $run);
        $data = $request->validate([
            'case_ids' => ['present', 'array', 'max:5000'],
            'case_ids.*' => ['integer', 'distinct'],
        ]);

        return response()->json($this->runs->syncCases($run, $data['case_ids']));
    }

    /**
     * Assign run case ke anggota project (Manager+). `assignee_id` null = lepas assignee.
     *
     * @response {"affected": 2}
     */
    public function assign(Request $request, TestRun $run): JsonResponse
    {
        $project = $this->authorizeProject('manage', $run);
        $data = $request->validate([
            'run_case_ids' => ['required', 'array', 'min:1', 'max:5000'],
            'run_case_ids.*' => ['integer', 'distinct'],
            'assignee_id' => ['present', 'nullable', 'integer', Rule::exists('users', 'id')->whereNull('deleted_at')],
        ]);

        // assignee harus anggota project (pemilik otomatis anggota Manager)
        if ($data['assignee_id'] !== null && $project->roleOf(User::findOrFail($data['assignee_id'])) === null) {
            throw ValidationException::withMessages(['assignee_id' => __('validation.exists', ['attribute' => 'assignee_id'])]);
        }

        $affected = $run->runCases()->whereKey($data['run_case_ids'])->update([
            'assignee_id' => $data['assignee_id'],
            'updated_at' => now(),
        ]);

        return response()->json(['affected' => $affected]);
    }

    /**
     * Set status banyak run case sekaligus (Reporter+). Tiap run case mendapat entri riwayat.
     * Bila project mengaktifkan bug otomatis, status Failed membuat bug untuk run case yang
     * belum punya bug (`auto_bugs`).
     *
     * @response {"affected": 5, "auto_bugs": [{"id": 9, "number": 4, "title": "Login gagal", "test_run_case_id": 12}]}
     */
    public function bulkResults(RecordResultRequest $request, TestRun $run): JsonResponse
    {
        $this->authorizeProject('report', $run);
        $data = $request->validated();

        $runCases = $run->runCases()->whereKey($data['run_case_ids'])->get();
        if ($runCases->count() !== count($data['run_case_ids'])) {
            throw ValidationException::withMessages(['run_case_ids' => __('validation.exists', ['attribute' => 'run_case_ids'])]);
        }
        $runCases->each->setRelation('run', $run);

        $affected = $this->runs->bulkResult($runCases, RunCaseStatus::from($data['status']), $request->user(), $data['note'] ?? null);
        $autoBugs = $this->bugs->autoCreateForFailures($run, $runCases, $request->user());

        return response()->json(['affected' => $affected, 'auto_bugs' => $this->bugRefs($autoBugs)]);
    }

    /**
     * Detail run case: test case lengkap, riwayat hasil, lampiran bukti.
     */
    public function show(TestRunCase $runCase): TestRunCaseResource
    {
        $this->authorizeProject('view', $runCase);

        return new TestRunCaseResource($runCase->load([
            'testCase.steps', 'testCase.tags', 'testCase.attachments',
            'assignee', 'lastExecutor', 'results.executor', 'attachments.uploader',
        ])->loadCount(['comments', 'bugs']));
    }

    /**
     * Catat hasil eksekusi (Reporter+): status, durasi (detik), catatan.
     * Bila project mengaktifkan bug otomatis dan status Failed, bug dibuat untuk run case yang
     * belum punya bug; ringkasannya ada di `meta.auto_bugs`.
     */
    public function storeResult(RecordResultRequest $request, TestRunCase $runCase): JsonResponse
    {
        $this->authorizeProject('report', $runCase);
        $data = $request->validated();

        $result = $this->runs->recordResult(
            $runCase,
            RunCaseStatus::from($data['status']),
            $request->user(),
            $data['duration_seconds'] ?? null,
            $data['note'] ?? null,
        );

        $runCase->refresh();
        $autoBugs = $this->bugs->autoCreateForFailures($runCase->run, collect([$runCase]), $request->user());

        return (new TestRunResultResource($result->load('executor')))
            ->additional(['meta' => ['auto_bugs' => $this->bugRefs($autoBugs)]])
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Ringkasan bug yang dibuat otomatis.
     *
     * @param  Collection<int, Bug>  $bugs
     * @return list<array{id: int, number: int, title: string, test_run_case_id: int|null}>
     */
    private function bugRefs(Collection $bugs): array
    {
        return $bugs->map(fn (Bug $bug) => [
            'id' => $bug->id,
            'number' => $bug->number,
            'title' => $bug->title,
            'test_run_case_id' => $bug->test_run_case_id,
        ])->values()->all();
    }

    /**
     * Riwayat eksekusi run case (terbaru dulu).
     */
    public function results(TestRunCase $runCase): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $runCase);

        return TestRunResultResource::collection($runCase->results()->with('executor')->get());
    }

    /**
     * Riwayat eksekusi test case di semua run (terbaru dulu, maks 100).
     */
    public function caseHistory(Request $request, TestCase $testCase): JsonResponse
    {
        $this->authorizeProject('view', $testCase);

        $rows = TestRunResult::query()
            ->whereHas('runCase', fn ($q) => $q->where('test_case_id', $testCase->id))
            ->with(['executor', 'runCase.run' => fn ($q) => $q->withTrashed()])
            ->latest('executed_at')->latest('id')
            ->limit(100)
            ->get();

        return response()->json(['data' => $rows->map(fn ($r) => (new TestRunResultResource($r))->toArray($request) + [
            'run' => ['id' => $r->runCase->run->id, 'name' => $r->runCase->run->name, 'is_deleted' => $r->runCase->run->trashed()],
        ])]);
    }
}
