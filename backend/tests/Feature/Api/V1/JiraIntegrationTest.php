<?php

use App\Enums\ExternalSyncState;
use App\Jobs\PollIssueTrackers;
use App\Jobs\SyncExternalIssueLink;
use App\Models\AuditLog;
use App\Models\Bug;
use App\Models\ExternalIssueLink;
use App\Models\IssueTrackerConnection;
use App\Models\Project;
use App\Services\AttachmentService;
use App\Services\IssueTracker\IssueTrackerService;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

/**
 * Jira palsu: rute berdasarkan method + path. $overrides["METHOD path"] = closure/response.
 *
 * @param  array<string, mixed>  $overrides
 */
function fakeJira(array $overrides = []): void
{
    // Http::fake menumpuk stub; daftarkan sekali per test dan ganti override-nya saja
    $GLOBALS['jiraOverrides'] = $overrides;
    if (app()->bound('jira.faked')) {
        return;
    }
    app()->instance('jira.faked', true);

    Http::fake(function (Request $request) {
        $overrides = $GLOBALS['jiraOverrides'];
        $path = parse_url($request->url(), PHP_URL_PATH);
        $route = $request->method().' '.str_replace('/rest/api/3/', '', $path);
        if (array_key_exists($route, $overrides)) {
            $override = $overrides[$route];

            return $override instanceof Closure ? $override($request) : $override;
        }

        return match (true) {
            $route === 'GET myself' => Http::response(['accountId' => 'abc', 'displayName' => 'Budi QA']),
            $route === 'GET project/TEL' => Http::response(['key' => 'TEL', 'name' => 'Telisik', 'issueTypes' => [
                ['name' => 'Bug', 'subtask' => false], ['name' => 'Task', 'subtask' => false], ['name' => 'Sub-task', 'subtask' => true],
            ]]),
            $route === 'GET project/TEL/statuses' => Http::response([
                ['name' => 'Bug', 'statuses' => [['name' => 'To Do'], ['name' => 'In Progress'], ['name' => 'Done']]],
                ['name' => 'Task', 'statuses' => [['name' => 'To Do'], ['name' => 'Done']]],
            ]),
            $route === 'GET priority/search' => Http::response(['values' => [['name' => 'Highest'], ['name' => 'High'], ['name' => 'Medium']]]),
            $route === 'POST issue' => Http::response(['id' => '10001', 'key' => 'TEL-1', 'self' => 'x'], 201),
            $route === 'POST issue/bulkfetch' => Http::response(['issues' => collect($request['issueIdsOrKeys'])->map(fn ($k) => [
                'id' => '10001', 'key' => 'TEL-1', 'fields' => ['summary' => 'S', 'status' => ['name' => 'To Do']],
            ])->all(), 'issueErrors' => []]),
            str_ends_with($route, '/comment') => Http::response(['id' => '777'], 201),
            str_ends_with($route, '/attachments') => Http::response([['id' => '1']]),
            $route === 'GET issue/picker' => Http::response(['sections' => [
                ['id' => 'hs', 'issues' => [['key' => 'TEL-5', 'id' => '5', 'summaryText' => 'Login gagal']]],
                ['id' => 'cs', 'issues' => [['key' => 'TEL-5', 'id' => '5', 'summaryText' => 'Login gagal'], ['key' => 'TEL-6', 'id' => '6', 'summaryText' => 'Logout']]],
            ]]),
            default => Http::response(['errorMessages' => ['unexpected '.$route]], 500),
        };
    });
}

function jiraConnection(Project $project, array $attributes = []): IssueTrackerConnection
{
    $connection = IssueTrackerConnection::makeDefault($project);
    $connection->fill($attributes + [
        'is_enabled' => true,
        'base_url' => 'https://acme.atlassian.net',
        'email' => 'qa@acme.test',
        'api_token' => 'rahasia-token',
        'project_key' => 'TEL',
        'issue_type' => 'Bug',
    ])->save();

    return $connection;
}

beforeEach(function () {
    $this->project = Project::factory()->create();
});

it('manages jira settings without ever exposing the api token', function () {
    $manager = actingAsUser(addMember($this->project, role: 'manager'));
    $url = "/api/v1/projects/{$this->project->id}/integrations/jira";

    $this->getJson($url)->assertOk()
        ->assertJsonPath('data.id', null)
        ->assertJsonPath('data.is_enabled', false)
        ->assertJsonPath('data.severity_priority_map.critical', 'Highest')
        ->assertJsonPath('data.status_map.2', ['external' => 'Done', 'status' => 'resolved']);

    // tidak bisa diaktifkan sebelum lengkap
    $this->putJson($url, ['is_enabled' => true, 'base_url' => 'https://acme.atlassian.net'])->assertJsonValidationErrors('is_enabled');
    // host di luar daftar yang diizinkan ditolak (cegah SSRF)
    $this->putJson($url, ['base_url' => 'https://10.0.0.1'])->assertJsonValidationErrors('base_url');
    $this->putJson($url, ['base_url' => 'http://acme.atlassian.net'])->assertJsonValidationErrors('base_url');

    $saved = $this->putJson($url, [
        'is_enabled' => true,
        'base_url' => 'https://acme.atlassian.net/',
        'email' => 'qa@acme.test',
        'api_token' => 'rahasia-token',
        'project_key' => 'tel',
        'issue_type' => 'Bug',
        'severity_priority_map' => ['critical' => 'Highest', 'major' => 'High', 'minor' => '', 'trivial' => 'Low'],
        'status_map' => [['external' => 'Selesai', 'status' => 'closed']],
    ])->assertOk()
        ->assertJsonPath('data.base_url', 'https://acme.atlassian.net')
        ->assertJsonPath('data.project_key', 'TEL')
        ->assertJsonPath('data.has_api_token', true)
        ->assertJsonPath('data.is_configured', true)
        ->assertJsonMissingPath('data.api_token')
        ->json('data');

    expect($saved['webhook_secret'])->toHaveLength(48)
        ->and($saved['webhook_url'])->toEndWith("/api/v1/webhooks/jira/{$saved['id']}")
        ->and((array) $saved['severity_priority_map'])->not->toHaveKey('minor');

    // token terenkripsi di database dan tidak masuk audit log
    $raw = DB::table('issue_tracker_connections')->value('api_token');
    expect($raw)->not->toContain('rahasia-token')
        ->and(IssueTrackerConnection::first()->api_token)->toBe('rahasia-token')
        ->and(json_encode(AuditLog::where('auditable_type', 'issue_tracker_connection')->get()))->not->toContain('rahasia-token');

    // token kosong = token lama tetap dipakai; secret bisa dibuat ulang
    $this->putJson($url, ['api_token' => '', 'issue_type' => 'Task', 'regenerate_webhook_secret' => true])->assertOk()
        ->assertJsonPath('data.has_api_token', true)
        ->assertJsonPath('data.issue_type', 'Task');
    expect(IssueTrackerConnection::first()->api_token)->toBe('rahasia-token')
        ->and(IssueTrackerConnection::first()->webhook_secret)->not->toBe($saved['webhook_secret']);

    actingAsUser(addMember($this->project, role: 'developer'));
    $this->getJson($url)->assertForbidden();
    $this->putJson($url, ['is_enabled' => false])->assertForbidden();
});

it('tests the connection using unsaved form values', function () {
    actingAsUser($this->project->owner);
    fakeJira();
    $url = "/api/v1/projects/{$this->project->id}/integrations/jira/test";

    $this->postJson($url, ['base_url' => 'https://acme.atlassian.net'])->assertJsonValidationErrors('email');

    $this->postJson($url, [
        'base_url' => 'https://acme.atlassian.net',
        'email' => 'qa@acme.test',
        'api_token' => 'tok',
        'project_key' => 'TEL',
        'issue_type' => 'bug',
    ])->assertOk()
        ->assertJsonPath('ok', true)
        ->assertJsonPath('account', 'Budi QA')
        ->assertJsonPath('project.name', 'Telisik')
        ->assertJsonPath('issue_types', ['Bug', 'Task'])
        ->assertJsonPath('statuses', ['To Do', 'In Progress', 'Done'])
        ->assertJsonPath('priorities', ['Highest', 'High', 'Medium'])
        ->assertJsonPath('issue_type_valid', true);

    Http::assertSent(fn (Request $r) => $r->hasHeader('Authorization', 'Basic '.base64_encode('qa@acme.test:tok')));
    expect(IssueTrackerConnection::count())->toBe(0);

    fakeJira(['GET myself' => Http::response(['errorMessages' => []], 401)]);
    $this->postJson($url, ['base_url' => 'https://acme.atlassian.net', 'email' => 'qa@acme.test', 'api_token' => 'x', 'project_key' => 'TEL'])
        ->assertOk()->assertJsonPath('ok', false)
        ->assertJsonPath('message', __('telisik.tracker.unauthorized'));
});

it('creates a jira issue from a bug with ADF content, priority mapping and attachments', function () {
    Storage::fake('local');
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    jiraConnection($this->project);
    fakeJira();
    $bug = Bug::factory()->create([
        'project_id' => $this->project->id,
        'title' => 'Tombol simpan mati',
        'severity' => 'critical',
        'description' => '<p>Klik <strong>Simpan</strong> tidak ada respons</p>',
        'steps_to_reproduce' => '<ol><li><p>Buka form</p></li><li><p>Klik simpan</p></li></ol>',
        'environment' => 'Chrome / staging',
    ]);
    app(AttachmentService::class)->store($bug, UploadedFile::fake()->create('log.txt', 1, 'text/plain'), $reporter);

    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'create'])
        ->assertAccepted()->assertJsonPath('data.mode', 'create');

    $link = ExternalIssueLink::sole();
    expect($link->sync_state)->toBe(ExternalSyncState::Synced)
        ->and($link->external_key)->toBe('TEL-1')
        ->and($link->external_id)->toBe('10001')
        ->and($link->external_url)->toBe('https://acme.atlassian.net/browse/TEL-1')
        ->and($link->external_status)->toBe('To Do')
        ->and($link->attempts)->toBe(1)
        ->and($link->metaValue('uploaded_attachment_ids'))->toHaveCount(1);

    Http::assertSent(function (Request $r) use ($bug) {
        if ($r->method() !== 'POST' || ! str_ends_with($r->url(), '/rest/api/3/issue')) {
            return false;
        }
        $fields = $r['fields'];
        $adf = json_encode($fields['description']);

        return $fields['project'] === ['key' => 'TEL']
            && $fields['issuetype'] === ['name' => 'Bug']
            && $fields['summary'] === 'Tombol simpan mati'
            && $fields['priority'] === ['name' => 'Highest']
            && $fields['labels'] === ['telisik']
            && $fields['description']['type'] === 'doc'
            && str_contains($adf, '"href":"http:\/\/localhost:3000\/id\/projects\/'.$bug->project_id.'\/bugs\/'.$bug->id.'"')
            && str_contains($adf, '{"type":"text","text":"Simpan","marks":[{"type":"strong"}]}')
            && str_contains($adf, '"type":"orderedList"')
            && str_contains($adf, 'Chrome \/ staging');
    });
    Http::assertSent(fn (Request $r) => str_ends_with($r->url(), 'issue/TEL-1/attachments') && $r->hasHeader('X-Atlassian-Token', 'no-check') && $r->isMultipart());

    // issue hanya dibuat sekali per bug
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'create'])->assertJsonValidationErrors('mode');

    $this->getJson("/api/v1/bugs/{$bug->id}/external-links")->assertOk()
        ->assertJsonPath('meta.tracker.enabled', true)
        ->assertJsonPath('data.0.external_key', 'TEL-1')
        ->assertJsonPath('data.0.sync_state', 'synced')
        ->assertJsonPath('data.0.uploaded_attachments_count', 1)
        ->assertJsonPath('data.0.creator.id', $reporter->id);
});

it('adds a comment to an existing issue and offers issue autocomplete', function () {
    actingAsUser(addMember($this->project, role: 'reporter'));
    jiraConnection($this->project);
    fakeJira(['POST issue/bulkfetch' => Http::response(['issues' => [
        ['id' => '5', 'key' => 'TEL-5', 'fields' => ['status' => ['name' => 'Done']]],
    ]])]);
    $bug = Bug::factory()->create(['project_id' => $this->project->id, 'status' => 'open']);

    $this->getJson("/api/v1/projects/{$this->project->id}/integrations/jira/issues?q=login")->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.key', 'TEL-5')
        ->assertJsonPath('data.0.summary', 'Login gagal')
        ->assertJsonPath('data.1.url', 'https://acme.atlassian.net/browse/TEL-6');

    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'comment'])->assertJsonValidationErrors('issue_key');
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'comment', 'issue_key' => 'bukan key'])->assertJsonValidationErrors('issue_key');

    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'comment', 'issue_key' => 'tel-5'])->assertAccepted()
        ->assertJsonPath('data.external_key', 'TEL-5');

    $link = ExternalIssueLink::sole();
    expect($link->sync_state)->toBe(ExternalSyncState::Synced)
        ->and($link->metaValue('comment_id'))->toBe('777')
        ->and($link->external_status)->toBe('Done')
        // status issue yang hanya dikomentari tidak mengubah status bug
        ->and($bug->fresh()->status->value)->toBe('open');
    Http::assertSent(fn (Request $r) => str_ends_with($r->url(), 'issue/TEL-5/comment') && $r['body']['type'] === 'doc');

    // kirim lagi ke issue yang sama = komentar baru pada tautan yang sama
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'comment', 'issue_key' => 'TEL-5'])->assertAccepted();
    expect(ExternalIssueLink::count())->toBe(1);
    Http::assertSentCount(5); // picker, comment, bulkfetch, comment, bulkfetch
});

it('retries without fields jira rejects and records non-retryable failures', function () {
    actingAsUser($this->project->owner);
    jiraConnection($this->project);
    $calls = 0;
    fakeJira(['POST issue' => function () use (&$calls) {
        $calls++;

        return $calls === 1
            ? Http::response(['errorMessages' => [], 'errors' => ['priority' => 'Field cannot be set.']], 400)
            : Http::response(['id' => '10001', 'key' => 'TEL-1'], 201);
    }]);
    $bug = Bug::factory()->create(['project_id' => $this->project->id]);

    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'create'])->assertAccepted();
    expect(ExternalIssueLink::sole()->external_key)->toBe('TEL-1');
    Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/issue') && ! isset($r['fields']['priority']));

    // kesalahan konfigurasi: gagal, pesan tampil, bisa dicoba ulang setelah diperbaiki
    $other = Bug::factory()->create(['project_id' => $this->project->id]);
    fakeJira(['POST issue' => Http::response(['errorMessages' => [], 'errors' => ['issuetype' => 'Specify a valid issue type']], 400)]);
    $this->postJson("/api/v1/bugs/{$other->id}/jira", ['mode' => 'create'])->assertAccepted();
    $failed = $other->externalLinks()->sole();
    expect($failed->sync_state)->toBe(ExternalSyncState::Failed)
        ->and($failed->last_error)->toBe('Jira HTTP 400 — issuetype: Specify a valid issue type');

    $this->postJson("/api/v1/external-links/{$failed->id}/retry")->assertJsonPath('data.sync_state', 'failed');
    fakeJira();
    $this->postJson("/api/v1/external-links/{$failed->id}/retry")->assertAccepted();
    expect($failed->fresh()->sync_state)->toBe(ExternalSyncState::Synced);
    $this->postJson("/api/v1/external-links/{$failed->id}/retry")->assertJsonValidationErrors('link');

    // integrasi nonaktif
    IssueTrackerConnection::query()->update(['is_enabled' => false]);
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'comment', 'issue_key' => 'TEL-9'])->assertJsonValidationErrors('mode');
    $this->getJson("/api/v1/bugs/{$bug->id}/external-links")->assertJsonPath('meta.tracker.enabled', false);
});

it('queues pushes and keeps project permissions', function () {
    Queue::fake();
    jiraConnection($this->project);
    $bug = Bug::factory()->create(['project_id' => $this->project->id]);

    actingAsUser(addMember($this->project, role: 'reporter'));
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'create'])->assertAccepted()->assertJsonPath('data.sync_state', 'pending');
    Queue::assertPushed(SyncExternalIssueLink::class);
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'create'])->assertJsonValidationErrors('mode');
    $link = ExternalIssueLink::sole();
    $this->deleteJson("/api/v1/external-links/{$link->id}")->assertForbidden();

    actingAsUser(addMember($this->project));
    $this->deleteJson("/api/v1/external-links/{$link->id}")->assertForbidden();

    $outsider = actingAsUser();
    $this->getJson("/api/v1/bugs/{$bug->id}/external-links")->assertForbidden();
    $this->postJson("/api/v1/bugs/{$bug->id}/jira", ['mode' => 'create'])->assertForbidden();

    actingAsUser($this->project->owner);
    $this->deleteJson("/api/v1/external-links/{$link->id}")->assertNoContent();
});

it('syncs bug status from verified jira webhooks', function () {
    $connection = jiraConnection($this->project, ['status_map' => [
        ['external' => 'In Progress', 'status' => 'in_progress'],
        ['external' => 'done', 'status' => 'resolved'],
    ]]);
    $bug = Bug::factory()->create(['project_id' => $this->project->id, 'status' => 'open']);
    $link = ExternalIssueLink::create([
        'issue_tracker_connection_id' => $connection->id, 'project_id' => $this->project->id,
        'linkable_type' => 'bug', 'linkable_id' => $bug->id, 'mode' => 'create',
        'external_key' => 'TEL-1', 'external_id' => '10001', 'sync_state' => 'synced',
    ]);
    $payload = json_encode(['webhookEvent' => 'jira:issue_updated', 'issue' => [
        'id' => '10001', 'key' => 'TEL-1', 'fields' => ['status' => ['name' => 'Done']],
    ]]);
    $url = "/api/v1/webhooks/jira/{$connection->id}";

    $this->call('POST', $url, [], [], [], [], $payload)->assertUnauthorized();
    $this->call('POST', $url, [], [], [], ['HTTP_X_HUB_SIGNATURE' => 'sha256=salah', 'CONTENT_TYPE' => 'application/json'], $payload)->assertUnauthorized();

    $signature = 'sha256='.hash_hmac('sha256', $payload, $connection->webhook_secret);
    $this->call('POST', $url, [], [], [], ['HTTP_X_HUB_SIGNATURE' => $signature, 'CONTENT_TYPE' => 'application/json'], $payload)
        ->assertOk()->assertJsonPath('updated', 1);

    $bug->refresh();
    expect($bug->status->value)->toBe('resolved')
        ->and($bug->resolved_at)->not->toBeNull()
        ->and($link->fresh()->external_status)->toBe('Done')
        ->and(AuditLog::where('auditable_type', 'bug')->where('event', 'updated')->whereNull('user_id')->count())->toBe(1);

    // secret lewat query juga diterima; status yang tidak dipetakan tidak mengubah bug
    $other = json_encode(['issue' => ['id' => '10001', 'key' => 'TEL-1', 'fields' => ['status' => ['name' => 'Review']]]]);
    $this->call('POST', $url.'?secret='.urlencode($connection->webhook_secret), [], [], [], ['CONTENT_TYPE' => 'application/json'], $other)
        ->assertOk();
    expect($bug->fresh()->status->value)->toBe('resolved')->and($link->fresh()->external_status)->toBe('Review');
});

it('polls jira for linked issue statuses on a schedule', function () {
    $connection = jiraConnection($this->project);
    $bug = Bug::factory()->create(['project_id' => $this->project->id, 'status' => 'open']);
    ExternalIssueLink::create([
        'issue_tracker_connection_id' => $connection->id, 'project_id' => $this->project->id,
        'linkable_type' => 'bug', 'linkable_id' => $bug->id, 'mode' => 'create',
        'external_key' => 'TEL-1', 'external_id' => '10001', 'sync_state' => 'synced',
    ]);
    fakeJira(['POST issue/bulkfetch' => Http::response(['issues' => [
        ['id' => '10001', 'key' => 'TEL-1', 'fields' => ['status' => ['name' => 'In Progress']]],
    ]])]);

    $this->artisan('telisik:trackers-poll')->assertSuccessful();

    expect($bug->fresh()->status->value)->toBe('in_progress')
        ->and($connection->fresh()->last_polled_at)->not->toBeNull();
    Http::assertSent(fn (Request $r) => str_ends_with($r->url(), 'issue/bulkfetch') && $r['issueIdsOrKeys'] === ['10001']);

    fakeJira(['POST issue/bulkfetch' => Http::response(['errorMessages' => ['Down']], 503)]);
    (new PollIssueTrackers)->handle(app(IssueTrackerService::class));
    expect($connection->fresh()->last_error)->toBe('Jira HTTP 503 — Down');

    $events = collect(app(Schedule::class)->events())->map->description;
    expect($events)->toContain('poll-issue-trackers');
});
