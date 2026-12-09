<?php

use App\Enums\RunCaseStatus;
use App\Models\Bug;
use App\Models\Folder;
use App\Models\Project;
use App\Models\SavedReport;
use App\Models\Tag;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Models\User;
use App\Services\TestRunService;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->travelTo(Carbon::parse('2026-12-10 05:00:00', 'UTC'));
    $this->project = Project::factory()->create(['created_at' => '2026-11-01 00:00:00']);
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id, 'name' => 'Checkout']);
    $this->cases = TestCase::factory()->count(4)->inFolder($this->folder)->create();
    $this->tester = addMember($this->project, User::factory()->create(['name' => 'Tari Tester']), 'reporter');
    $this->other = addMember($this->project, User::factory()->create(['name' => 'Oki Other']), 'reporter');
    $this->base = "/api/v1/projects/{$this->project->id}/reports";
});

function reportRun(Project $project, $cases, array $attributes = []): TestRun
{
    $run = TestRun::factory()->create(['project_id' => $project->id] + $attributes);
    foreach ($cases as $case) {
        TestRunCase::create(['test_run_id' => $run->id, 'test_case_id' => $case->id]);
    }

    return $run;
}

/** Catat hasil eksekusi pada waktu tertentu (UTC). */
function executeAt(TestRun $run, TestCase $case, RunCaseStatus $status, User $by, string $at, ?int $duration = null): void
{
    test()->travelTo(Carbon::parse($at, 'UTC'));
    $runCase = $run->runCases()->where('test_case_id', $case->id)->firstOrFail();
    app(TestRunService::class)->recordResult($runCase, $status, $by, $duration);
    test()->travelBack();
    test()->travelTo(Carbon::parse('2026-12-10 05:00:00', 'UTC'));
}

it('reports executions per day in the reader timezone with pass rate and run progress', function () {
    actingAsUser($this->tester);
    $run = reportRun($this->project, $this->cases, ['name' => 'Sprint 7', 'due_date' => '2026-12-12']);
    [$a, $b, $c] = $this->cases;
    // 20:00 UTC = 03:00 WIB hari berikutnya.
    executeAt($run, $a, RunCaseStatus::Passed, $this->tester, '2026-12-08 20:00:00', 60);
    executeAt($run, $b, RunCaseStatus::Failed, $this->tester, '2026-12-09 03:00:00', 120);
    executeAt($run, $c, RunCaseStatus::Passed, $this->other, '2026-12-09 04:00:00');
    // Hasil lama di luar rentang 7 hari.
    executeAt($run, $a, RunCaseStatus::Passed, $this->tester, '2026-11-20 03:00:00', 30);

    $response = $this->getJson("{$this->base}/execution?period=7d&tz=Asia/Jakarta")->assertOk();

    $response->assertJsonPath('range', ['from' => '2026-12-04', 'to' => '2026-12-10', 'interval' => 'day', 'timezone' => 'Asia/Jakarta'])
        ->assertJsonPath('summary.executions', 3)
        ->assertJsonPath('summary.passed', 2)
        ->assertJsonPath('summary.pass_rate', 66.7)
        ->assertJsonPath('summary.avg_duration_seconds', 90)
        ->assertJsonPath('summary.testers', 2)
        ->assertJsonPath('trend.categories.5', '2026-12-09');
    $trend = collect($response->json('trend.rows'))->keyBy('period');
    expect($trend['2026-12-09'])->toMatchArray(['passed' => 2, 'failed' => 1, 'total' => 3, 'pass_rate' => 66.7])
        ->and($trend['2026-12-08']['total'])->toBe(0)
        ->and($response->json('trend.series.0'))->toBe(['key' => 'passed', 'data' => [0, 0, 0, 0, 0, 2, 0]])
        ->and($response->json('distribution.rows.1'))->toBe(['status' => 'failed', 'executions' => 1, 'share' => 33.3]);

    $runRow = $response->json('runs.rows.0');
    expect($runRow)->toMatchArray([
        'run' => 'Sprint 7', 'passed' => 2, 'failed' => 1, 'untested' => 1, 'total' => 4,
        'progress' => 75, 'pass_rate' => 66.7, 'due_date' => '2026-12-12',
    ]);

    // Mingguan dan rentang tanggal kustom.
    $this->getJson("{$this->base}/execution?period=custom&from=2026-11-01&to=2026-12-10&interval=week")
        ->assertOk()
        ->assertJsonPath('range.interval', 'week')
        ->assertJsonPath('summary.executions', 4)
        ->assertJsonPath('trend.categories.0', '2026-10-26');
});

it('filters executions by run and by test case tag', function () {
    actingAsUser($this->tester);
    $tag = Tag::factory()->create(['project_id' => $this->project->id, 'name' => 'smoke']);
    $this->cases[0]->tags()->attach($tag);
    $first = reportRun($this->project, $this->cases);
    $second = reportRun($this->project, $this->cases);
    executeAt($first, $this->cases[0], RunCaseStatus::Passed, $this->tester, '2026-12-09 03:00:00');
    executeAt($first, $this->cases[1], RunCaseStatus::Failed, $this->tester, '2026-12-09 03:00:00');
    executeAt($second, $this->cases[0], RunCaseStatus::Failed, $this->tester, '2026-12-09 03:00:00');

    $this->getJson("{$this->base}/execution?run_ids[]={$first->id}")
        ->assertJsonPath('summary.executions', 2)
        ->assertJsonCount(1, 'runs.rows');
    $this->getJson("{$this->base}/execution?tag_ids[]={$tag->id}")
        ->assertJsonPath('summary.executions', 2)
        ->assertJsonPath('summary.passed', 1);
    $this->getJson("{$this->base}/execution?run_ids[]={$first->id}&tag_ids[]={$tag->id}")
        ->assertJsonPath('summary.executions', 1)
        ->assertJsonPath('runs.rows.0.total', 1);

    // Run yang dihapus tidak dihitung.
    $second->delete();
    $this->getJson("{$this->base}/execution")->assertJsonPath('summary.executions', 2);
});

it('reports activity per tester with average duration', function () {
    actingAsUser($this->tester);
    $run = reportRun($this->project, $this->cases);
    executeAt($run, $this->cases[0], RunCaseStatus::Passed, $this->other, '2026-12-08 03:00:00', 100);
    executeAt($run, $this->cases[1], RunCaseStatus::Passed, $this->other, '2026-12-08 04:00:00', 200);
    executeAt($run, $this->cases[2], RunCaseStatus::Blocked, $this->other, '2026-12-08 05:00:00');
    executeAt($run, $this->cases[3], RunCaseStatus::Failed, $this->tester, '2026-12-08 06:00:00', 40);

    $rows = $this->getJson("{$this->base}/testers")->assertOk()->json('testers.rows');

    expect($rows)->toHaveCount(2)
        ->and($rows[0])->toMatchArray([
            'tester' => 'Oki Other', 'executions' => 3, 'passed' => 2, 'blocked' => 1,
            'pass_rate' => 66.7, 'avg_duration' => 150, 'total_duration' => 300,
        ])
        ->and($rows[1])->toMatchArray(['tester' => 'Tari Tester', 'executions' => 1, 'failed' => 1, 'avg_duration' => 40])
        ->and(array_keys($rows[0]))->not->toContain('email');
});

it('reports bugs by severity, status, module, trend, and time to resolve', function () {
    actingAsUser($this->tester);
    $other = Folder::factory()->create(['project_id' => $this->project->id, 'name' => 'Bayar', 'parent_id' => $this->folder->id]);

    $this->travelTo(Carbon::parse('2026-12-05 02:00:00', 'UTC'));
    $critical = Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'critical', 'folder_id' => $other->id]);
    Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'minor', 'folder_id' => $this->folder->id]);
    Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'minor', 'folder_id' => null, 'status' => 'in_progress']);
    $this->travelTo(Carbon::parse('2026-12-06 08:00:00', 'UTC'));
    $critical->update(['status' => 'resolved']);
    $this->travelTo(Carbon::parse('2026-10-01 02:00:00', 'UTC'));
    Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'major']);
    $this->travelTo(Carbon::parse('2026-12-10 05:00:00', 'UTC'));

    $response = $this->getJson("{$this->base}/bugs?period=30d")->assertOk();

    $response->assertJsonPath('summary', [
        'created' => 3, 'resolved' => 1, 'active' => 3, 'active_critical' => 0, 'avg_resolution_hours' => 30,
    ])
        ->assertJsonPath('by_severity.series.0.data', [1, 0, 2, 0])
        ->assertJsonPath('by_severity.rows.0', ['severity' => 'critical', 'bugs' => 1, 'active' => 0, 'resolved' => 1])
        ->assertJsonPath('by_status.rows.0', ['status' => 'open', 'bugs' => 1, 'share' => 33.3])
        ->assertJsonPath('resolution.rows.0', ['severity' => 'critical', 'resolved' => 1, 'avg_hours' => 30])
        ->assertJsonPath('resolution.rows.1.avg_hours', null);

    $folders = collect($response->json('by_folder.rows'))->keyBy('folder');
    expect($folders->keys()->all())->toEqualCanonicalizing(['Checkout / Bayar', 'Checkout', 'Tanpa modul'])
        ->and($folders['Checkout / Bayar'])->toMatchArray(['bugs' => 1, 'active' => 0, 'resolved' => 1]);

    $trend = collect($response->json('trend.rows'))->keyBy('period');
    expect($trend['2026-12-05'])->toMatchArray(['created' => 3, 'resolved' => 0])
        ->and($trend['2026-12-06'])->toMatchArray(['created' => 0, 'resolved' => 1]);

    $this->getJson("{$this->base}/bugs?period=all")->assertJsonPath('summary.created', 4);
});

it('forecasts when a run will finish from its execution pace', function () {
    actingAsUser($this->tester);
    $run = reportRun($this->project, $this->cases, ['due_date' => '2026-12-11']);

    $this->getJson("/api/v1/runs/{$run->id}/forecast")->assertOk()
        ->assertJsonPath('data.state', 'not_started')
        ->assertJsonPath('data.estimated_completion_date', null);

    // 2 dari 4 case dalam 2 hari (8–9 Des) → 1 case/hari → sisa 2 case selesai 11 Des, tepat tenggat.
    executeAt($run, $this->cases[0], RunCaseStatus::Passed, $this->tester, '2026-12-08 03:00:00');
    executeAt($run, $this->cases[1], RunCaseStatus::Failed, $this->tester, '2026-12-09 03:00:00');
    $this->travelTo(Carbon::parse('2026-12-09 05:00:00', 'UTC'));

    $this->getJson("/api/v1/runs/{$run->id}/forecast?tz=Asia/Jakarta")->assertOk()
        ->assertJsonPath('data.executed', 2)
        ->assertJsonPath('data.remaining', 2)
        ->assertJsonPath('data.velocity_per_day', 1)
        ->assertJsonPath('data.started_on', '2026-12-08')
        ->assertJsonPath('data.estimated_completion_date', '2026-12-11')
        ->assertJsonPath('data.state', 'on_track');

    $run->update(['due_date' => '2026-12-10']);
    $this->getJson("/api/v1/runs/{$run->id}/forecast")->assertJsonPath('data.state', 'at_risk');

    $this->travelTo(Carbon::parse('2026-12-15 05:00:00', 'UTC'));
    $this->getJson("/api/v1/runs/{$run->id}/forecast")->assertJsonPath('data.state', 'overdue');

    executeAt($run, $this->cases[2], RunCaseStatus::Passed, $this->tester, '2026-12-15 03:00:00');
    executeAt($run, $this->cases[3], RunCaseStatus::Passed, $this->tester, '2026-12-15 04:00:00');
    $this->getJson("/api/v1/runs/{$run->id}/forecast")
        ->assertJsonPath('data.state', 'completed')
        ->assertJsonPath('data.estimated_completion_date', '2026-12-15');
});

it('validates report filters and hides reports from non-members', function () {
    actingAsUser($this->tester);
    $this->getJson("{$this->base}/execution?period=custom")->assertJsonValidationErrors(['from', 'to']);
    $this->getJson("{$this->base}/execution?period=custom&from=2020-01-01&to=2026-01-01")->assertJsonValidationErrors('to');
    $this->getJson("{$this->base}/execution?period=custom&from=2026-12-05&to=2026-12-01")->assertJsonValidationErrors('to');
    $this->getJson("{$this->base}/execution?tz=Mars/Base")->assertJsonValidationErrors('tz');
    $this->getJson("{$this->base}/dataset?metric=nope")->assertJsonValidationErrors('metric');
    $this->getJson("{$this->base}/dataset?metric=bug_trend&period=7d")->assertOk()
        ->assertJsonPath('data.metric', 'bug_trend')
        ->assertJsonCount(7, 'data.categories');

    actingAsUser();
    $this->getJson("{$this->base}/execution")->assertForbidden();
    $this->getJson("{$this->base}/bugs")->assertForbidden();
});

it('keeps saved reports private unless shared', function () {
    $manager = addMember($this->project, role: 'manager');
    actingAsUser($this->tester);

    $id = $this->postJson("/api/v1/projects/{$this->project->id}/saved-reports", [
        'name' => 'Bug mingguan',
        'metric' => 'bug_trend',
        'filters' => ['period' => '90d', 'interval' => 'week', 'run_ids' => ['3', 3]],
    ])->assertCreated()
        ->assertJsonPath('data.chart_type', 'bar')
        ->assertJsonPath('data.filters', ['period' => '90d', 'from' => null, 'to' => null, 'interval' => 'week', 'run_ids' => [3], 'tag_ids' => []])
        ->assertJsonPath('data.is_shared', false)
        ->assertJsonPath('data.can_edit', true)
        ->json('data.id');

    $this->postJson("/api/v1/projects/{$this->project->id}/saved-reports", ['name' => 'X', 'metric' => 'bug_trend', 'chart_type' => 'horizontal_bar'])
        ->assertJsonValidationErrors('chart_type');
    $this->postJson("/api/v1/projects/{$this->project->id}/saved-reports", ['name' => 'X', 'metric' => 'run_progress', 'filters' => ['period' => 'custom']])
        ->assertJsonValidationErrors(['filters.from', 'filters.to']);

    // Anggota lain dan manager tidak melihat report privat.
    actingAsUser($this->other);
    $this->getJson("/api/v1/projects/{$this->project->id}/saved-reports")->assertJsonCount(0, 'data');
    $this->getJson("/api/v1/saved-reports/{$id}")->assertForbidden();
    actingAsUser($manager);
    $this->getJson("/api/v1/saved-reports/{$id}/run")->assertForbidden();

    actingAsUser($this->tester);
    // Tipe chart tetap selama masih cocok untuk metrik baru; bila tidak, kembali ke bawaan metrik.
    $this->patchJson("/api/v1/saved-reports/{$id}", ['is_shared' => true, 'metric' => 'bugs_by_folder'])
        ->assertOk()
        ->assertJsonPath('data.chart_type', 'bar');
    $this->patchJson("/api/v1/saved-reports/{$id}", ['metric' => 'pass_rate_trend', 'chart_type' => 'line'])->assertOk();
    $this->patchJson("/api/v1/saved-reports/{$id}", ['metric' => 'bugs_by_folder'])->assertJsonPath('data.chart_type', 'horizontal_bar');

    // Setelah dibagikan: anggota lain bisa melihat tetapi tidak mengubah; manager bisa.
    actingAsUser($this->other);
    $this->getJson("/api/v1/projects/{$this->project->id}/saved-reports")->assertJsonPath('data.0.can_edit', false);
    $this->getJson("/api/v1/saved-reports/{$id}/run")->assertOk()->assertJsonPath('data.metric', 'bugs_by_folder');
    $this->patchJson("/api/v1/saved-reports/{$id}", ['name' => 'Ganti'])->assertForbidden();
    $this->deleteJson("/api/v1/saved-reports/{$id}")->assertForbidden();
    actingAsUser($manager);
    $this->patchJson("/api/v1/saved-reports/{$id}", ['name' => 'Bug per modul'])->assertOk();

    actingAsUser(addMember($this->project, role: 'reporter'));
    $this->postJson("/api/v1/projects/{$this->project->id}/saved-reports", ['name' => 'Y', 'metric' => 'bug_trend'])->assertCreated();
    actingAsUser();
    $this->getJson("/api/v1/projects/{$this->project->id}/saved-reports")->assertForbidden();

    actingAsUser($this->tester);
    $this->deleteJson("/api/v1/saved-reports/{$id}")->assertNoContent();
    expect(SavedReport::withTrashed()->find($id)->trashed())->toBeTrue();
    $this->getJson("/api/v1/saved-reports/{$id}")->assertNotFound();
});

it('exports a saved report as csv and pdf in the reader language', function () {
    $run = reportRun($this->project, $this->cases);
    executeAt($run, $this->cases[0], RunCaseStatus::Passed, $this->tester, '2026-12-09 03:00:00', 75);
    executeAt($run, $this->cases[1], RunCaseStatus::Failed, $this->tester, '2026-12-09 04:00:00');
    $report = SavedReport::factory()->shared()->create([
        'project_id' => $this->project->id,
        'owner_id' => $this->tester->id,
        'name' => 'Aktivitas tester',
        'metric' => 'tester_activity',
        'chart_type' => 'horizontal_bar',
        'filters' => ['period' => '7d'],
    ]);
    actingAsUser($this->other);

    $this->other->update(['locale' => 'id']);
    $csv = $this->get("/api/v1/saved-reports/{$report->id}/export?format=csv")
        ->assertOk()
        ->assertHeader('Content-Type', 'text/csv; charset=UTF-8')
        ->assertDownload('aktivitas-tester-20261210.csv')
        ->streamedContent();
    $lines = explode("\n", trim(substr($csv, 3)));
    expect($lines[0])->toBe('Tester,Eksekusi,Lulus,Gagal,Terblokir,"Uji ulang",Dilewati,"Pass rate (%)","Rata-rata durasi (detik)","Total durasi (detik)"')
        ->and($lines[1])->toBe('"Tari Tester",2,1,1,0,0,0,50,75,75');

    // Bahasa profil pengguna lebih diutamakan daripada header Accept-Language.
    $this->other->update(['locale' => 'en']);
    $english = $this->get("/api/v1/saved-reports/{$report->id}/export", ['Accept-Language' => 'id'])->streamedContent();
    expect($english)->toContain('Tester,Executions,Passed,Failed');

    // Bahasa UI yang dikirim frontend mengalahkan bahasa profil.
    $this->other->update(['locale' => 'id']);
    expect($this->get("/api/v1/saved-reports/{$report->id}/export?locale=en")->streamedContent())->toContain('Tester,Executions');
    $this->getJson("/api/v1/saved-reports/{$report->id}/export?locale=fr")->assertJsonValidationErrors('locale');

    $pdf = $this->get("/api/v1/saved-reports/{$report->id}/export?format=pdf&tz=Asia/Jakarta")
        ->assertOk()
        ->assertHeader('Content-Type', 'application/pdf')
        ->assertDownload('aktivitas-tester-20261210.pdf');
    expect(substr($pdf->getContent(), 0, 5))->toBe('%PDF-');

    $this->getJson("/api/v1/saved-reports/{$report->id}/export?format=xlsx")->assertJsonValidationErrors('format');
});
