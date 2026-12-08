<?php

namespace App\Http\Controllers\Api\V1\Sessions;

use App\Enums\TestCasePriority;
use App\Http\Controllers\Controller;
use App\Http\Requests\Sessions\SessionEntryRequest;
use App\Http\Resources\SessionEntryResource;
use App\Models\ExploratorySession;
use App\Models\ExploratorySessionEntry;
use App\Services\ExploratorySessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * @group Exploratory Session
 */
class SessionEntryController extends Controller
{
    /** Relasi yang dimuat untuk setiap catatan. */
    private const WITH = ['author', 'attachments.uploader', 'bugs', 'convertedTestCase'];

    public function __construct(private readonly ExploratorySessionService $sessions) {}

    /**
     * Catatan sesi, urut posisi timer. Untuk polling kirim `since` (nilai `meta.server_time` dari
     * respons sebelumnya): hanya catatan yang berubah sejak itu yang dikirim, termasuk catatan yang
     * dihapus (`is_deleted: true`).
     *
     * @queryParam since string Waktu ISO 8601. Example: 2026-12-08T10:15:00.000+07:00
     *
     * @response {"data": [{"id": 4, "type": "bug", "body": "Total tidak berubah", "offset_seconds": 754, "is_deleted": false}], "meta": {"server_time": "2026-12-08T10:15:05.120+07:00"}}
     */
    public function index(Request $request, ExploratorySession $session): JsonResponse
    {
        $this->authorizeProject('view', $session);
        $request->validate(['since' => ['nullable', 'date']]);
        $serverTime = now();

        $query = $session->entries()->with(self::WITH)->orderBy('offset_seconds')->orderBy('id');
        if ($request->filled('since')) {
            $since = Date::parse($request->string('since')->value());
            $query->withTrashed()->where(fn ($q) => $q->where('updated_at', '>=', $since)->orWhere('deleted_at', '>=', $since));
        }

        return SessionEntryResource::collection($query->get())
            ->additional(['meta' => ['server_time' => $serverTime->format('Y-m-d\TH:i:s.vP')]])
            ->response();
    }

    /**
     * Tulis catatan (Reporter+) pada posisi timer saat ini. Sesi harus sedang berlangsung.
     * Lampiran diunggah terpisah lewat POST /session-entries/{entry}/attachments.
     */
    public function store(SessionEntryRequest $request, ExploratorySession $session): JsonResponse
    {
        $this->authorizeProject('report', $session);

        $entry = $this->sessions->addEntry($session, $request->validated(), $request->user());

        return (new SessionEntryResource($entry->load(self::WITH)))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Ubah jenis / isi catatan. Diizinkan untuk penulis (Reporter+) atau Developer+.
     */
    public function update(SessionEntryRequest $request, ExploratorySessionEntry $entry): SessionEntryResource
    {
        $this->authorizeEntryChange($request, $entry);

        $this->sessions->updateEntry($entry, $request->validated());

        return new SessionEntryResource($entry->load(self::WITH));
    }

    /**
     * Hapus catatan. Diizinkan untuk penulis (Reporter+) atau Developer+. Bug hasil konversi tetap ada.
     */
    public function destroy(Request $request, ExploratorySessionEntry $entry): Response
    {
        $this->authorizeEntryChange($request, $entry);

        $entry->delete();
        $entry->session->touch();

        return response()->noContent();
    }

    /**
     * Jadikan catatan test case (Developer+) di folder yang dipilih. Isi catatan menjadi deskripsi,
     * lampiran ikut disalin. Mengembalikan catatan dengan `converted_test_case`.
     *
     * @bodyParam folder_id integer required Folder tujuan di project yang sama. Example: 3
     * @bodyParam title string Judul; default baris pertama catatan.
     * @bodyParam priority string Prioritas test case. Example: high
     */
    public function storeTestCase(Request $request, ExploratorySessionEntry $entry): SessionEntryResource
    {
        $this->authorizeProject('design', $entry);
        $data = $request->validate([
            'folder_id' => ['required', 'integer'],
            'title' => ['nullable', 'string', 'max:255'],
            'priority' => ['nullable', Rule::enum(TestCasePriority::class)],
        ]);

        $this->sessions->convertToTestCase($entry, $data, $request->user());

        return new SessionEntryResource($entry->load(self::WITH));
    }

    private function authorizeEntryChange(Request $request, ExploratorySessionEntry $entry): void
    {
        $project = $entry->owningProject();
        $isAuthor = $entry->author_id === $request->user()->id && Gate::allows('report', $project);
        if (! $isAuthor) {
            Gate::authorize('design', $project);
        }
    }
}
