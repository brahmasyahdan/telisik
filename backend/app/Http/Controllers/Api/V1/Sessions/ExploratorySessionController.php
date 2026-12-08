<?php

namespace App\Http\Controllers\Api\V1\Sessions;

use App\Enums\SessionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Sessions\SessionRequest;
use App\Http\Resources\ExploratorySessionResource;
use App\Http\Resources\UserResource;
use App\Models\ExploratorySession;
use App\Models\Project;
use App\Services\ExploratorySessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * @group Exploratory Session
 */
class ExploratorySessionController extends Controller
{
    public function __construct(private readonly ExploratorySessionService $sessions) {}

    /**
     * Daftar sesi exploratory project (terbaru diubah dulu).
     *
     * @queryParam q string Cari judul, charter, atau area.
     * @queryParam status[] string Filter status (`planned`, `in_progress`, `completed`).
     * @queryParam tester_id integer Hanya sesi yang diikuti tester ini.
     * @queryParam per_page integer Maks 100.
     */
    public function index(Request $request, Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);
        $request->validate([
            'q' => ['nullable', 'string', 'max:200'],
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::enum(SessionStatus::class)],
            'tester_id' => ['nullable', 'integer'],
        ]);

        $sessions = $project->exploratorySessions()
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = $request->string('q')->trim()->value();
                $like = '%'.addcslashes($term, '%_\\').'%';
                $query->where(fn ($w) => $w->whereLike('title', $like)
                    ->orWhereRaw("search_vector @@ plainto_tsquery('simple', ?)", [$term]));
            })
            ->when($request->filled('status'), fn ($q) => $q->whereIn('status', (array) $request->input('status')))
            ->when($request->filled('tester_id'), fn ($q) => $q->whereHas('testers', fn ($t) => $t->whereKey($request->integer('tester_id'))))
            ->with(['creator', 'testers', 'tags'])
            ->withCount(['entries', 'bugs'])
            ->latest('updated_at')->latest('id')
            ->paginate($this->perPage($request, 25))
            ->withQueryString();

        return ExploratorySessionResource::collection($sessions);
    }

    /**
     * Buat sesi (Reporter+). Pembuat otomatis menjadi tester.
     */
    public function store(SessionRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('report', $project);

        $session = $this->sessions->create($project, $request->validated(), $request->user());

        return $this->detail($session)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Detail sesi beserta tester dan tag.
     */
    public function show(ExploratorySession $session): ExploratorySessionResource
    {
        $this->authorizeProject('view', $session);

        return $this->detail($session);
    }

    /**
     * Ubah sesi (Reporter+): judul, charter, area, timebox, tester, tag.
     */
    public function update(SessionRequest $request, ExploratorySession $session): ExploratorySessionResource
    {
        $this->authorizeProject('report', $session);

        $this->sessions->update($session, $request->validated());

        return $this->detail($session);
    }

    /**
     * Hapus sesi (soft delete). Diizinkan untuk pembuat (Reporter+) atau Manager+.
     */
    public function destroy(Request $request, ExploratorySession $session): Response
    {
        $project = $session->owningProject();
        $isCreator = $session->created_by === $request->user()->id && Gate::allows('report', $project);
        if (! $isCreator) {
            Gate::authorize('manage', $project);
        }

        $session->delete();

        return response()->noContent();
    }

    /**
     * Mulai / lanjutkan timer (Reporter+). Sesi yang sudah selesai dibuka kembali.
     */
    public function start(Request $request, ExploratorySession $session): ExploratorySessionResource
    {
        $this->authorizeProject('report', $session);
        $this->sessions->start($session);
        $this->sessions->join($session, $request->user());

        return $this->detail($session);
    }

    /**
     * Jeda timer (Reporter+).
     */
    public function pause(ExploratorySession $session): ExploratorySessionResource
    {
        $this->authorizeProject('report', $session);

        return $this->detail($this->sessions->pause($session));
    }

    /**
     * Selesaikan sesi (Reporter+): timer berhenti, durasi akhir tersimpan.
     */
    public function complete(ExploratorySession $session): ExploratorySessionResource
    {
        $this->authorizeProject('report', $session);

        return $this->detail($this->sessions->complete($session));
    }

    /**
     * Ganti daftar tester sesi (Reporter+). Tester baru harus anggota project.
     *
     * @bodyParam user_ids integer[] required Example: [2, 3]
     */
    public function testers(Request $request, ExploratorySession $session): ExploratorySessionResource
    {
        $this->authorizeProject('report', $session);
        $data = $request->validate([
            'user_ids' => ['present', 'array', 'max:50'],
            'user_ids.*' => ['integer', 'distinct'],
        ]);

        $this->sessions->syncTesters($session, $data['user_ids']);

        return $this->detail($session);
    }

    /**
     * Ringkasan sesi: durasi vs timebox, jumlah catatan per jenis, bug dan test case yang dibuat,
     * serta jumlah catatan per tester.
     *
     * @response {"data": {"elapsed_seconds": 2710, "timebox_seconds": 3600, "is_over_timebox": false, "entry_counts": {"note": 3, "observation": 2, "question": 1, "bug": 2}, "total_entries": 8, "bugs": [], "test_cases": [], "testers": []}}
     */
    public function summary(Request $request, ExploratorySession $session): JsonResponse
    {
        $this->authorizeProject('view', $session);

        $summary = $this->sessions->summary($session->load('testers'));
        $summary['testers'] = array_map(fn ($tester) => [
            ...$tester,
            'user' => (new UserResource($tester['user']))->resolve($request),
        ], $summary['testers']);

        return response()->json(['data' => $summary]);
    }

    private function detail(ExploratorySession $session): ExploratorySessionResource
    {
        return new ExploratorySessionResource(
            $session->load(['creator', 'testers', 'tags'])->loadCount(['entries', 'bugs'])
        );
    }
}
