<?php

namespace App\Http\Controllers\Api\V1;

use App\Contracts\BelongsToProject;
use App\Http\Controllers\Controller;
use App\Http\Resources\AttachmentResource;
use App\Models\Attachment;
use App\Models\Bug;
use App\Models\ExploratorySessionEntry;
use App\Models\TestCase;
use App\Models\TestRunCase;
use App\Services\AttachmentService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @group Lampiran
 */
class AttachmentController extends Controller
{
    public function __construct(private readonly AttachmentService $attachments) {}

    /**
     * Unggah lampiran test case (Developer+). Kirim `files[]` (multipart), maks 10 file per request.
     *
     * @bodyParam files file[] required File lampiran.
     * @bodyParam title string Judul opsional (dipakai untuk semua file).
     */
    public function storeForCase(Request $request, TestCase $testCase): JsonResponse
    {
        $this->authorizeProject('design', $testCase);

        return $this->storeFiles($request, $testCase);
    }

    /**
     * Unggah lampiran bukti eksekusi pada run case (Reporter+).
     *
     * @bodyParam files file[] required File lampiran.
     */
    public function storeForRunCase(Request $request, TestRunCase $runCase): JsonResponse
    {
        $this->authorizeProject('report', $runCase);

        return $this->storeFiles($request, $runCase);
    }

    /**
     * Daftar lampiran bug (terbaru dulu).
     */
    public function indexForBug(Bug $bug): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $bug);

        return AttachmentResource::collection($bug->attachments()->with('uploader')->get());
    }

    /**
     * Unggah lampiran bug (Reporter+).
     *
     * @bodyParam files file[] required File lampiran.
     * @bodyParam title string Judul opsional (dipakai untuk semua file).
     */
    public function storeForBug(Request $request, Bug $bug): JsonResponse
    {
        $this->authorizeProject('report', $bug);

        return $this->storeFiles($request, $bug);
    }

    /**
     * Unggah lampiran catatan sesi exploratory (Reporter+), mis. screenshot atau rekaman layar.
     *
     * @bodyParam files file[] required File lampiran.
     */
    public function storeForSessionEntry(Request $request, ExploratorySessionEntry $entry): JsonResponse
    {
        $this->authorizeProject('report', $entry);

        $response = $this->storeFiles($request, $entry);
        // catatan dianggap berubah agar polling tester lain ikut memuat lampirannya
        $entry->touch();

        return $response;
    }

    /**
     * Minta ulang signed URL lampiran (URL lama kedaluwarsa setelah 30 menit).
     *
     * @response {"url": "https://api.example/api/v1/files/1?expires=...&signature=...", "preview_url": null, "expires_in": 1800}
     */
    public function url(Attachment $attachment): JsonResponse
    {
        $this->authorizeProject('view', $attachment);
        $ttl = (int) config('telisik.attachments.signed_url_ttl_minutes');

        return response()->json([
            'url' => $attachment->signedUrl(ttlMinutes: $ttl),
            'preview_url' => $attachment->isImage() || $attachment->mime_type === 'application/pdf'
                ? $attachment->signedUrl(inline: true, ttlMinutes: $ttl) : null,
            'expires_in' => $ttl * 60,
        ]);
    }

    /**
     * Hapus lampiran. Diizinkan untuk pengunggah (Reporter+) atau Developer+.
     */
    public function destroy(Request $request, Attachment $attachment): Response
    {
        $project = $attachment->owningProject();
        $user = $request->user();
        $isUploader = $attachment->uploaded_by === $user->id && Gate::allows('report', $project);

        if (! $isUploader) {
            Gate::authorize('design', $project);
        }

        $this->attachments->delete($attachment);
        if ($attachment->attachable instanceof ExploratorySessionEntry) {
            $attachment->attachable->touch();
        }

        return response()->noContent();
    }

    /**
     * Unduh / tampilkan file lewat signed URL (tanpa token; tanda tangan yang memberi akses).
     *
     * @unauthenticated
     */
    public function file(Request $request, Attachment $attachment): StreamedResponse
    {
        $disk = Storage::disk($attachment->disk);
        abort_unless($disk->exists($attachment->path), Response::HTTP_NOT_FOUND);

        $headers = [
            'Content-Type' => $attachment->mime_type ?: 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=300',
        ];
        // SVG/HTML tidak pernah ditampilkan inline (cegah XSS dari file unggahan)
        $inline = $request->boolean('inline') && ($attachment->isImage() || $attachment->mime_type === 'application/pdf')
            && $attachment->mime_type !== 'image/svg+xml';

        return $inline
            ? $disk->response($attachment->path, $attachment->original_name, $headers)
            : $disk->download($attachment->path, $attachment->original_name, $headers);
    }

    /**
     * Simpan beberapa file sekaligus untuk parent apa pun yang dimiliki project.
     */
    protected function storeFiles(Request $request, Model&BelongsToProject $parent): JsonResponse
    {
        $request->validate([
            'files' => ['required', 'array', 'min:1', 'max:'.config('telisik.attachments.max_files')],
            'files.*' => AttachmentService::fileRules(),
            'title' => ['nullable', 'string', 'max:255'],
        ]);

        $stored = collect($request->file('files'))
            ->map(fn ($file) => $this->attachments->store($parent, $file, $request->user(), $request->input('title')))
            ->each(fn (Attachment $a) => $a->setRelation('uploader', $request->user()));

        return AttachmentResource::collection($stored)->response()->setStatusCode(Response::HTTP_CREATED);
    }
}
