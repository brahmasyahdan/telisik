<?php

namespace App\Http\Controllers\Api\V1\Bugs;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\TestCasePriority;
use App\Http\Controllers\Controller;
use App\Http\Requests\Bugs\BugRequest;
use App\Http\Resources\BugResource;
use App\Models\Bug;
use App\Models\Project;
use App\Models\TestRunCase;
use App\Services\BugService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * @group Bug
 */
class BugController extends Controller
{
    /** Urutan yang didukung parameter `sort` (awalan `-` = menurun). */
    private const SORTS = ['number', 'created_at', 'updated_at', 'severity', 'priority', 'status'];

    public function __construct(private readonly BugService $bugs) {}

    /**
     * Daftar bug project.
     *
     * @queryParam q string Cari judul/isi, atau nomor bug (`12` / `#12`).
     * @queryParam severity[] string Filter severity.
     * @queryParam status[] string Filter status. Pakai `active` untuk open + in_progress + reopened.
     * @queryParam priority[] string Filter prioritas.
     * @queryParam assignee_id integer Filter assignee; `0` = belum di-assign.
     * @queryParam reporter_id integer Filter pelapor.
     * @queryParam folder_id integer Filter modul (folder).
     * @queryParam test_case_id integer Bug yang terkait test case ini.
     * @queryParam is_public boolean Filter bug publik.
     * @queryParam sort string `number`, `created_at`, `updated_at`, `severity` (critical dulu), `priority`, `status`; awalan `-` untuk menurun. Default `-number`. Example: -updated_at
     * @queryParam per_page integer Maks 100. Example: 25
     */
    public function index(Request $request, Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);
        $request->validate([
            'q' => ['nullable', 'string', 'max:200'],
            'severity' => ['nullable', 'array'],
            'severity.*' => [Rule::enum(BugSeverity::class)],
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::in([...BugStatus::values(), 'active'])],
            'priority' => ['nullable', 'array'],
            'priority.*' => [Rule::enum(TestCasePriority::class)],
            'assignee_id' => ['nullable', 'integer'],
            'reporter_id' => ['nullable', 'integer'],
            'folder_id' => ['nullable', 'integer'],
            'test_case_id' => ['nullable', 'integer'],
            'is_public' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in([...self::SORTS, ...array_map(fn ($s) => "-{$s}", self::SORTS)])],
        ]);

        $query = Bug::query()->whereBelongsTo($project)
            ->when($request->filled('q'), fn ($q) => $this->search($q, $request->string('q')->trim()->value()))
            ->when($request->filled('severity'), fn ($q) => $q->whereIn('severity', (array) $request->input('severity')))
            ->when($request->filled('status'), fn ($q) => $q->whereIn('status', $this->statuses((array) $request->input('status'))))
            ->when($request->filled('priority'), fn ($q) => $q->whereIn('priority', (array) $request->input('priority')))
            ->when($request->has('assignee_id'), function ($q) use ($request) {
                $id = $request->integer('assignee_id');
                $id === 0 ? $q->whereNull('assignee_id') : $q->where('assignee_id', $id);
            })
            ->when($request->filled('reporter_id'), fn ($q) => $q->where('reporter_id', $request->integer('reporter_id')))
            ->when($request->filled('folder_id'), fn ($q) => $q->where('folder_id', $request->integer('folder_id')))
            ->when($request->filled('test_case_id'), fn ($q) => $q->where('test_case_id', $request->integer('test_case_id')))
            ->when($request->has('is_public') && $request->input('is_public') !== null, fn ($q) => $q->where('is_public', $request->boolean('is_public')))
            ->with(['reporter', 'assignee', 'folder'])
            ->withCount(['attachments', 'comments']);

        $this->applySort($query, $request->input('sort', '-number'));

        return BugResource::collection($query->paginate($this->perPage($request, 25))->withQueryString());
    }

    /**
     * Buat bug (Reporter+). Field rich text berupa HTML dari editor.
     */
    public function store(BugRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('report', $project);
        $this->authorizePublication($request, $project);

        $bug = $this->bugs->create($project, $request->validated(), $request->user());

        return $this->created($bug);
    }

    /**
     * Detail bug beserta lampiran dan sumbernya (test case / run case).
     */
    public function show(Bug $bug): BugResource
    {
        $this->authorizeProject('view', $bug);

        return new BugResource($this->loadDetail($bug));
    }

    /**
     * Ubah bug (Reporter+). Mengubah `is_public` / `public_summary` butuh Manager+.
     * Status `resolved`/`closed` mengisi `resolved_at`/`closed_at`; status lain mengosongkannya.
     */
    public function update(BugRequest $request, Bug $bug): BugResource
    {
        $project = $this->authorizeProject('report', $bug);
        $this->authorizePublication($request, $project, $bug);

        $this->bugs->update($bug, $request->validated());

        return new BugResource($this->loadDetail($bug));
    }

    /**
     * Hapus bug (soft delete). Diizinkan untuk pelapor (Reporter+) atau Manager+.
     */
    public function destroy(Request $request, Bug $bug): Response
    {
        $project = $bug->owningProject();
        $isReporter = $bug->reporter_id === $request->user()->id && Gate::allows('report', $project);
        if (! $isReporter) {
            Gate::authorize('manage', $project);
        }

        $bug->delete();

        return response()->noContent();
    }

    /**
     * Bug yang dibuat dari run case ini.
     */
    public function indexForRunCase(TestRunCase $runCase): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $runCase);

        return BugResource::collection(
            $runCase->bugs()->with(['reporter', 'assignee'])->latest('number')->get()
        );
    }

    /**
     * Isian awal bug dari run case (belum disimpan): judul & langkah dari test case,
     * actual result dari catatan hasil Failed terakhir, severity dari prioritas case.
     *
     * @response {"data": {"title": "Login dengan password salah", "steps_to_reproduce": "<ol><li>...</li></ol>", "expected_result": null, "actual_result": "<p>Error 500</p>", "severity": "major", "priority": "high", "environment": null, "folder_id": 3, "test_case_id": 12, "attachments_count": 1}}
     */
    public function draftFromRunCase(TestRunCase $runCase): JsonResponse
    {
        $this->authorizeProject('report', $runCase);

        return response()->json(['data' => $this->bugs->draftFromRunCase($runCase) + [
            'attachments_count' => $runCase->attachments()->count(),
        ]]);
    }

    /**
     * Buat bug dari run case (Reporter+). Field yang tidak dikirim diisi otomatis (lihat draft);
     * lampiran bukti run case ikut disalin kecuali `copy_attachments=false`.
     */
    public function storeFromRunCase(BugRequest $request, TestRunCase $runCase): JsonResponse
    {
        $project = $this->authorizeProject('report', $runCase);
        $this->authorizePublication($request, $project);

        $bug = $this->bugs->createFromRunCase($runCase, $request->validated(), $request->user());

        return $this->created($bug);
    }

    private function created(Bug $bug): JsonResponse
    {
        return (new BugResource($this->loadDetail($bug)))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    private function loadDetail(Bug $bug): Bug
    {
        return $bug->load([
            'reporter', 'assignee', 'folder', 'testCase',
            'runCase.run' => fn ($q) => $q->withTrashed(),
            'attachments.uploader',
        ])->loadCount(['attachments', 'comments']);
    }

    /**
     * Menampilkan bug di halaman publik adalah keputusan Manager+.
     */
    private function authorizePublication(Request $request, Project $project, ?Bug $bug = null): void
    {
        $changesVisibility = $request->has('is_public') && $request->boolean('is_public') !== (bool) $bug?->is_public;
        $changesSummary = $request->has('public_summary')
            && (trim((string) $request->input('public_summary')) ?: null) !== $bug?->public_summary;

        if ($changesVisibility || $changesSummary) {
            Gate::authorize('manage', $project);
        }
    }

    /**
     * @param  Builder<Bug>  $query
     */
    private function search(Builder $query, string $term): void
    {
        if (preg_match('/^#?(\d{1,9})$/', $term, $m)) {
            $query->where('number', (int) $m[1]);

            return;
        }

        $like = '%'.addcslashes($term, '%_\\').'%';
        $query->where(fn ($w) => $w->whereLike('title', $like)
            ->orWhereRaw("search_vector @@ plainto_tsquery('simple', ?)", [$term]));
    }

    /**
     * @param  list<string>  $statuses
     * @return list<string>
     */
    private function statuses(array $statuses): array
    {
        if (in_array('active', $statuses, true)) {
            $statuses = [...array_diff($statuses, ['active']), ...array_map(fn ($s) => $s->value, BugStatus::active())];
        }

        return array_values(array_unique($statuses));
    }

    /**
     * @param  Builder<Bug>  $query
     */
    private function applySort(Builder $query, string $sort): void
    {
        $direction = str_starts_with($sort, '-') ? 'desc' : 'asc';
        $column = ltrim($sort, '-');

        $ranked = [
            'severity' => BugSeverity::values(),
            'priority' => TestCasePriority::values(),
            'status' => BugStatus::values(),
        ];
        if (isset($ranked[$column])) {
            $cases = collect($ranked[$column])->map(fn ($v, $i) => "WHEN '{$v}' THEN {$i}")->implode(' ');
            $query->orderByRaw("CASE {$column} {$cases} END {$direction}");
        } else {
            $query->orderBy($column, $direction);
        }
        $query->orderByDesc('number');
    }
}
