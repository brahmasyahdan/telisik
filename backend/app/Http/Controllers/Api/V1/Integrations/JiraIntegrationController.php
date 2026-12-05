<?php

namespace App\Http\Controllers\Api\V1\Integrations;

use App\Enums\IssueTrackerType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Integrations\JiraConnectionRequest;
use App\Http\Resources\IssueTrackerConnectionResource;
use App\Models\IssueTrackerConnection;
use App\Models\Project;
use App\Services\IssueTracker\IssueTrackerManager;
use App\Services\IssueTracker\IssueTrackerService;
use App\Support\IssueTracker\ExternalIssue;
use App\Support\IssueTracker\IssueTrackerException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

/**
 * @group Integrasi Jira
 */
class JiraIntegrationController extends Controller
{
    public function __construct(
        private readonly IssueTrackerService $trackers,
        private readonly IssueTrackerManager $manager,
    ) {}

    /**
     * Pengaturan Jira project (Manager+). Bila belum pernah disimpan, mengembalikan nilai bawaan
     * (`id` null). API token tidak pernah dikembalikan.
     */
    public function show(Project $project): IssueTrackerConnectionResource
    {
        $this->authorizeProject('manage', $project);

        return new IssueTrackerConnectionResource($this->connection($project));
    }

    /**
     * Simpan pengaturan Jira (Manager+). `api_token` kosong/tidak dikirim = token lama dipakai.
     * Mengaktifkan (`is_enabled`) memerlukan semua field koneksi terisi.
     */
    public function update(JiraConnectionRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('manage', $project);
        $connection = $this->connection($project);
        $this->fill($connection, $request->validated());

        if ($connection->is_enabled && ! $connection->isConfigured()) {
            throw ValidationException::withMessages(['is_enabled' => __('telisik.tracker.not_enabled', ['provider' => 'Jira'])]);
        }
        if ($request->boolean('regenerate_webhook_secret') && $connection->exists) {
            $connection->webhook_secret = IssueTrackerConnection::newWebhookSecret();
        }
        $connection->save();

        return (new IssueTrackerConnectionResource($connection->refresh()))->response()->setStatusCode(Response::HTTP_OK);
    }

    /**
     * Test Connection (Manager+): cek kredensial dan project memakai pengaturan tersimpan yang
     * ditimpa isian form (belum perlu disimpan). Mengembalikan akun, issue type, status, dan
     * prioritas Jira untuk membantu pengisian mapping.
     *
     * @response {"ok": true, "account": "Budi", "project": {"key": "TEL", "name": "Telisik"}, "issue_types": ["Bug", "Task"], "statuses": ["To Do", "Done"], "priorities": ["High"], "issue_type_valid": true}
     * @response {"ok": false, "message": "Autentikasi Jira gagal (periksa email dan API token)."}
     */
    public function test(JiraConnectionRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('manage', $project);
        $connection = $this->connection($project);
        $this->fill($connection, Arr::except($request->validated(), ['is_enabled']));

        foreach (['base_url', 'email', 'api_token', 'project_key'] as $field) {
            if (blank($connection->{$field})) {
                throw ValidationException::withMessages([$field => __('validation.required', ['attribute' => $field])]);
            }
        }

        try {
            $info = $this->manager->for($connection)->testConnection();
        } catch (IssueTrackerException $e) {
            return response()->json(['ok' => false, 'message' => $e->getMessage()]);
        }

        $issueType = (string) $connection->issue_type;

        return response()->json(['ok' => true] + $info + [
            'issue_type_valid' => $issueType === '' ? null : in_array(mb_strtolower($issueType), array_map('mb_strtolower', $info['issue_types']), true),
        ]);
    }

    /**
     * Autocomplete issue Jira berdasarkan key atau teks (Reporter+), untuk mode "tambah komentar".
     *
     * @queryParam q string required Issue key atau kata kunci. Example: TEL-12
     *
     * @response {"data": [{"key": "TEL-12", "id": "10012", "url": "https://acme.atlassian.net/browse/TEL-12", "summary": "Login gagal", "status": null}]}
     */
    public function issues(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProject('report', $project);
        $data = $request->validate(['q' => ['required', 'string', 'max:100']]);

        $connection = $this->trackers->connectionFor($project);
        if ($connection === null || ! $connection->isUsable()) {
            throw ValidationException::withMessages(['q' => __('telisik.tracker.not_enabled', ['provider' => 'Jira'])]);
        }

        try {
            $issues = $this->manager->for($connection)->searchIssues($data['q']);
        } catch (IssueTrackerException $e) {
            return response()->json(['message' => $e->getMessage()], Response::HTTP_BAD_GATEWAY);
        }

        return response()->json(['data' => array_map(fn (ExternalIssue $i) => $i->toArray(), $issues)]);
    }

    private function connection(Project $project): IssueTrackerConnection
    {
        return $this->trackers->connectionFor($project, IssueTrackerType::Jira)
            ?? IssueTrackerConnection::makeDefault($project, IssueTrackerType::Jira);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function fill(IssueTrackerConnection $connection, array $data): void
    {
        if (array_key_exists('api_token', $data) && $data['api_token'] === null) {
            unset($data['api_token']);
        }
        if (isset($data['severity_priority_map'])) {
            $data['severity_priority_map'] = array_filter($data['severity_priority_map'], fn ($v) => filled($v));
        }
        if (isset($data['status_map'])) {
            $data['status_map'] = array_values(array_map(fn ($row) => ['external' => trim($row['external']), 'status' => $row['status']], $data['status_map']));
        }
        $connection->fill(Arr::except($data, ['regenerate_webhook_secret']));
    }
}
