<?php

namespace App\Http\Controllers\Api\V1\Integrations;

use App\Enums\ExternalLinkMode;
use App\Http\Controllers\Controller;
use App\Http\Resources\ExternalIssueLinkResource;
use App\Models\Bug;
use App\Models\ExternalIssueLink;
use App\Services\IssueTracker\IssueTrackerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * @group Integrasi Jira
 */
class ExternalIssueLinkController extends Controller
{
    public function __construct(private readonly IssueTrackerService $trackers) {}

    /**
     * Daftar issue Jira yang tertaut ke bug, beserta status sinkronisasi. `meta.tracker` memberi
     * tahu apakah integrasi aktif (untuk menampilkan tombol kirim).
     */
    public function index(Bug $bug): AnonymousResourceCollection
    {
        $project = $this->authorizeProject('view', $bug);
        $connection = $this->trackers->connectionFor($project);

        return ExternalIssueLinkResource::collection($bug->externalLinks()->with(['tracker', 'creator'])->get())
            ->additional(['meta' => ['tracker' => [
                'provider' => 'jira',
                'enabled' => (bool) $connection?->isUsable(),
                'project_key' => $connection?->project_key,
            ]]]);
    }

    /**
     * Kirim bug ke Jira (Reporter+), diproses di antrean. Mode `create` membuat issue baru (sekali
     * per bug); mode `comment` menambah komentar ke `issue_key` yang ada. Lampiran bug ikut
     * diunggah bila `include_attachments` = true.
     *
     * @bodyParam mode string required `create` atau `comment`. Example: create
     * @bodyParam issue_key string Wajib untuk mode comment. Example: TEL-12
     * @bodyParam include_attachments boolean Default true.
     */
    public function store(Request $request, Bug $bug): JsonResponse
    {
        $project = $this->authorizeProject('report', $bug);
        if (is_string($request->input('issue_key'))) {
            $request->merge(['issue_key' => Str::upper(trim($request->input('issue_key')))]);
        }
        $data = $request->validate([
            'mode' => ['required', Rule::enum(ExternalLinkMode::class)],
            'issue_key' => ['nullable', 'required_if:mode,comment', 'string', 'max:100', 'regex:/^[A-Z][A-Z0-9_]*-\d+$/'],
            'include_attachments' => ['sometimes', 'boolean'],
        ]);

        $connection = $this->trackers->connectionFor($project);
        if ($connection === null) {
            throw ValidationException::withMessages(['mode' => __('telisik.tracker.not_enabled', ['provider' => 'Jira'])]);
        }
        $mode = ExternalLinkMode::from($data['mode']);

        $link = $this->trackers->push(
            $bug,
            $connection,
            $mode,
            $mode === ExternalLinkMode::Comment ? $data['issue_key'] : null,
            $request->boolean('include_attachments', true),
            $request->user(),
        );

        return (new ExternalIssueLinkResource($link->fresh(['tracker', 'creator'])))
            ->response()->setStatusCode(Response::HTTP_ACCEPTED);
    }

    /**
     * Coba ulang sinkronisasi yang gagal (Reporter+).
     */
    public function retry(ExternalIssueLink $link): JsonResponse
    {
        $this->authorizeProject('report', $link);
        $this->trackers->retry($link);

        return (new ExternalIssueLinkResource($link->fresh(['tracker', 'creator'])))
            ->response()->setStatusCode(Response::HTTP_ACCEPTED);
    }

    /**
     * Lepas tautan (Manager+). Issue di Jira tidak dihapus.
     */
    public function destroy(ExternalIssueLink $link): Response
    {
        $this->authorizeProject('manage', $link);
        $link->delete();

        return response()->noContent();
    }
}
