<?php

namespace App\Http\Controllers\Api\V1\TestCases;

use App\Enums\TestCasePriority;
use App\Http\Controllers\Controller;
use App\Http\Requests\TestCases\TestCaseRequest;
use App\Http\Resources\TestCaseResource;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use App\Services\TestCaseService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * @group Folder & Test Case
 */
class TestCaseController extends Controller
{
    private const SORTABLE = ['id', 'title', 'external_id', 'priority', 'type', 'automation_status', 'created_at', 'updated_at'];

    public function __construct(private readonly TestCaseService $cases) {}

    /**
     * Daftar test case dalam folder.
     *
     * @queryParam include_subfolders boolean Sertakan test case dari subfolder. Example: false
     * @queryParam q string Cari judul atau external ID. Example: login
     * @queryParam priority[] string Filter prioritas. Example: high
     * @queryParam type[] string Filter tipe. Example: functional
     * @queryParam automation_status[] string Filter status otomasi.
     * @queryParam tag_ids[] integer Filter tag (salah satu cocok).
     * @queryParam sort string Kolom urut; awali `-` untuk menurun. Example: -updated_at
     * @queryParam per_page integer Maks 500. Example: 100
     */
    public function index(Request $request, Folder $folder): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $folder);

        $folderIds = $request->boolean('include_subfolders') ? $folder->descendantIdsWithSelf() : [$folder->id];
        $query = TestCase::query()->whereIn('folder_id', $folderIds);

        return $this->listing($request, $query);
    }

    /**
     * Daftar test case seluruh project (mis. untuk memilih case ke test run).
     *
     * @queryParam folder_id integer Batasi ke satu folder.
     */
    public function projectIndex(Request $request, Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);

        $query = $project->testCases()->getQuery()
            ->when($request->filled('folder_id'), fn (Builder $q) => $q->where('folder_id', $request->integer('folder_id')));

        return $this->listing($request, $query);
    }

    /**
     * Buat test case di folder (Developer+). Boleh sekaligus mengirim `steps` dan `tag_ids`.
     */
    public function store(TestCaseRequest $request, Folder $folder): JsonResponse
    {
        $this->authorizeProject('design', $folder);

        $case = $this->cases->create($folder, $request->validated(), $request->user());

        return (new TestCaseResource($this->loadDetail($case)))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Detail test case beserta langkah, tag, dan lampiran.
     */
    public function show(TestCase $testCase): TestCaseResource
    {
        $this->authorizeProject('view', $testCase);

        return new TestCaseResource($this->loadDetail($testCase));
    }

    /**
     * Ubah test case (Developer+). `steps` menggantikan seluruh langkah; `tag_ids` menggantikan tag;
     * `folder_id` memindah case.
     */
    public function update(TestCaseRequest $request, TestCase $testCase): TestCaseResource
    {
        $this->authorizeProject('design', $testCase);

        $this->cases->update($testCase, $request->validated(), $request->user());

        return new TestCaseResource($this->loadDetail($testCase->refresh()));
    }

    /**
     * Hapus test case (Developer+).
     */
    public function destroy(TestCase $testCase): Response
    {
        $this->authorizeProject('design', $testCase);

        $testCase->delete();

        return response()->noContent();
    }

    /**
     * Duplikasi test case di folder yang sama (Developer+).
     */
    public function duplicate(Request $request, TestCase $testCase): JsonResponse
    {
        $this->authorizeProject('design', $testCase);

        $copy = $this->cases->duplicate($testCase, null, $request->user(), titleSuffix: ' ('.__('telisik.copy').')');

        return (new TestCaseResource($this->loadDetail($copy)))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * @param  Builder<TestCase>  $query
     */
    private function listing(Request $request, Builder $query): AnonymousResourceCollection
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:200'],
            'priority' => ['nullable', 'array'],
            'type' => ['nullable', 'array'],
            'automation_status' => ['nullable', 'array'],
            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer'],
            'sort' => ['nullable', 'string'],
        ]);

        if ($request->filled('q')) {
            $term = '%'.addcslashes($request->string('q')->trim()->value(), '%_\\').'%';
            $query->where(fn (Builder $q) => $q->whereLike('title', $term)->orWhereLike('external_id', $term));
        }
        foreach (['priority', 'type', 'automation_status'] as $filter) {
            if ($request->filled($filter)) {
                $query->whereIn($filter, (array) $request->input($filter));
            }
        }
        if ($request->filled('tag_ids')) {
            $query->whereHas('tags', fn (Builder $q) => $q->whereIn('tags.id', (array) $request->input('tag_ids')));
        }

        $sort = (string) $request->query('sort', 'id');
        $direction = str_starts_with($sort, '-') ? 'desc' : 'asc';
        $column = ltrim($sort, '-');
        $column = in_array($column, self::SORTABLE, true) ? $column : 'id';

        if ($column === 'priority') {
            $order = implode(',', array_map(fn ($p) => "'{$p}'", TestCasePriority::values()));
            $query->orderByRaw("array_position(ARRAY[{$order}]::text[], priority::text) {$direction}");
        } else {
            $query->orderBy($column, $direction);
        }
        if ($column !== 'id') {
            $query->orderBy('id');
        }

        $cases = $query->with('tags')->withCount('steps')
            ->paginate($this->perPage($request, 100, 500))
            ->withQueryString();

        return TestCaseResource::collection($cases);
    }

    private function loadDetail(TestCase $case): TestCase
    {
        return $case->load(['steps', 'tags', 'attachments.uploader', 'creator', 'updater']);
    }
}
