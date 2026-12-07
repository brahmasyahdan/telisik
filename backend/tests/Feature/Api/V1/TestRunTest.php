<?php

use App\Enums\RunCaseStatus;
use App\Models\Folder;
use App\Models\Project;
use App\Models\Tag;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Models\User;
use App\Services\TestRunService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id]);
    $this->cases = TestCase::factory()->count(3)->inFolder($this->folder)->create();
});

function runWithCases(Project $project, $cases): TestRun
{
    $run = TestRun::factory()->create(['project_id' => $project->id]);
    foreach ($cases as $case) {
        TestRunCase::create(['test_run_id' => $run->id, 'test_case_id' => $case->id]);
    }

    return $run;
}

it('creates a run with cases and tags and reports progress', function () {
    actingAsUser(addMember($this->project, role: 'reporter'));
    $tag = Tag::factory()->create(['project_id' => $this->project->id]);

    $run = $this->postJson("/api/v1/projects/{$this->project->id}/runs", [
        'name' => 'Sprint 1',
        'case_ids' => $this->cases->pluck('id')->all(),
        'tag_ids' => [$tag->id],
        'due_date' => '2026-12-31',
    ])->assertCreated()
        ->assertJsonPath('data.status', 'new')
        ->assertJsonPath('data.progress.total', 3)
        ->assertJsonPath('data.progress.counts.untested', 3)
        ->assertJsonPath('data.progress.pass_rate', null)
        ->assertJsonPath('data.due_date', '2026-12-31')
        ->assertJsonPath('data.tags.0.id', $tag->id)
        ->json('data');

    $this->getJson("/api/v1/projects/{$this->project->id}/runs")
        ->assertOk()->assertJsonPath('data.0.id', $run['id'])->assertJsonPath('data.0.progress.total', 3);
});

it('syncs cases in a run, keeping existing results', function () {
    actingAsUser($this->project->owner);
    $run = runWithCases($this->project, $this->cases->take(2));
    $kept = $run->runCases()->where('test_case_id', $this->cases[0]->id)->first();
    $kept->update(['status' => 'passed']);
    $extra = TestCase::factory()->inFolder($this->folder)->create();

    $this->putJson("/api/v1/runs/{$run->id}/cases", ['case_ids' => [$this->cases[0]->id, $extra->id]])
        ->assertOk()->assertJson(['added' => 1, 'removed' => 1]);

    expect($run->runCases()->count())->toBe(2)
        ->and($kept->fresh()->status->value)->toBe('passed');

    $foreign = TestCase::factory()->create();
    $this->putJson("/api/v1/runs/{$run->id}/cases", ['case_ids' => [$foreign->id]])->assertJsonValidationErrors('case_ids');
});

it('keeps cases whose test case was deleted when syncing a run', function () {
    actingAsUser($this->project->owner);
    $run = runWithCases($this->project, $this->cases->take(2));
    $deleted = $this->cases[0];
    $run->runCases()->where('test_case_id', $deleted->id)->update(['status' => 'failed']);
    $deleted->delete();

    // Editor run mengirim ulang semua case yang ada di run, termasuk yang test case-nya sudah dihapus.
    $this->putJson("/api/v1/runs/{$run->id}/cases", ['case_ids' => [$deleted->id, $this->cases[1]->id, $this->cases[2]->id]])
        ->assertOk()->assertJson(['added' => 1, 'removed' => 0]);
    expect($run->runCases()->where('test_case_id', $deleted->id)->value('status')->value)->toBe('failed');

    // Case yang sudah dihapus tidak bisa ditambahkan ke run lain.
    $other = runWithCases($this->project, []);
    $this->putJson("/api/v1/runs/{$other->id}/cases", ['case_ids' => [$deleted->id]])->assertJsonValidationErrors('case_ids');

    // Case yang dihapus tetap bisa dikeluarkan dari run.
    $this->putJson("/api/v1/runs/{$run->id}/cases", ['case_ids' => [$this->cases[1]->id]])
        ->assertOk()->assertJson(['added' => 0, 'removed' => 2]);
});

it('records results with history and starts the run', function () {
    $tester = actingAsUser(addMember($this->project, role: 'reporter'));
    $run = runWithCases($this->project, $this->cases);
    $runCase = $run->runCases()->first();

    $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'failed', 'duration_seconds' => 42, 'note' => '<p>Error 500</p>'])
        ->assertCreated()->assertJsonPath('data.status', 'failed')->assertJsonPath('data.executed_by.id', $tester->id);
    $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'blocked'])->assertCreated();

    $this->getJson("/api/v1/run-cases/{$runCase->id}")
        ->assertOk()
        ->assertJsonPath('data.status', 'blocked')
        ->assertJsonPath('data.last_executed_by.id', $tester->id)
        ->assertJsonCount(2, 'data.results')
        ->assertJsonPath('data.results.0.status', 'blocked')
        ->assertJsonPath('data.test_case.id', $runCase->test_case_id);

    $run->refresh();
    expect($run->status->value)->toBe('in_progress')->and($run->started_at)->not->toBeNull();

    $this->getJson("/api/v1/cases/{$runCase->test_case_id}/history")
        ->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.run.id', $run->id);
});

it('sets results in bulk and filters run cases', function () {
    actingAsUser($this->project->owner);
    $run = runWithCases($this->project, $this->cases);
    $ids = $run->runCases()->pluck('id')->take(2)->all();

    $this->postJson("/api/v1/runs/{$run->id}/results", ['run_case_ids' => $ids, 'status' => 'passed'])
        ->assertOk()->assertJson(['affected' => 2]);

    $this->getJson("/api/v1/runs/{$run->id}/cases?status[]=passed")->assertJsonCount(2, 'data');
    $this->getJson("/api/v1/runs/{$run->id}/cases?status[]=untested")->assertJsonCount(1, 'data');
    $this->getJson("/api/v1/runs/{$run->id}/progress")
        ->assertOk()->assertJson(['total' => 3, 'executed' => 2, 'pass_rate' => 100]);
});

it('lets managers assign members only', function () {
    $run = runWithCases($this->project, $this->cases);
    $ids = $run->runCases()->pluck('id')->all();
    $developer = addMember($this->project, role: 'developer');

    actingAsUser($developer);
    $this->patchJson("/api/v1/runs/{$run->id}/cases/assignee", ['run_case_ids' => $ids, 'assignee_id' => $developer->id])
        ->assertForbidden();

    actingAsUser($this->project->owner);
    $this->patchJson("/api/v1/runs/{$run->id}/cases/assignee", ['run_case_ids' => $ids, 'assignee_id' => $developer->id])
        ->assertOk()->assertJson(['affected' => 3]);
    $this->getJson("/api/v1/runs/{$run->id}/cases?assignee_id={$developer->id}")->assertJsonCount(3, 'data');

    $outsider = User::factory()->create();
    $this->patchJson("/api/v1/runs/{$run->id}/cases/assignee", ['run_case_ids' => $ids, 'assignee_id' => $outsider->id])
        ->assertJsonValidationErrors('assignee_id');
    $this->patchJson("/api/v1/runs/{$run->id}/cases/assignee", ['run_case_ids' => $ids, 'assignee_id' => null])->assertOk();
    $this->getJson("/api/v1/runs/{$run->id}/cases?assignee_id=0")->assertJsonCount(3, 'data');
});

it('completes runs and hides deleted runs', function () {
    actingAsUser($this->project->owner);
    $run = runWithCases($this->project, $this->cases);
    $runCase = $run->runCases()->first();

    $this->patchJson("/api/v1/runs/{$run->id}", ['status' => 'done'])->assertOk()->assertJsonPath('data.status', 'done');
    expect($run->fresh()->completed_at)->not->toBeNull();
    $this->patchJson("/api/v1/runs/{$run->id}", ['status' => 'in_progress']);
    expect($run->fresh()->completed_at)->toBeNull();

    $this->deleteJson("/api/v1/runs/{$run->id}")->assertNoContent();
    $this->assertSoftDeleted($run);
    $this->getJson("/api/v1/run-cases/{$runCase->id}")->assertNotFound();
});

it('exports runs as csv, json, and junit', function () {
    actingAsUser($this->project->owner);
    $run = runWithCases($this->project, $this->cases);
    [$a, $b] = $run->runCases()->orderBy('id')->take(2)->get();
    app(TestRunService::class)->recordResult($a, RunCaseStatus::Failed, null, 5, '<p>Boom</p>');
    app(TestRunService::class)->recordResult($b, RunCaseStatus::Passed, null);

    $csv = $this->get("/api/v1/runs/{$run->id}/export")->assertOk()->streamedContent();
    expect(substr_count(trim($csv), "\n"))->toBe(3)->and($csv)->toContain('failed');

    $json = json_decode($this->get("/api/v1/runs/{$run->id}/export?format=json")->streamedContent(), true);
    expect($json['cases'])->toHaveCount(3)->and($json['cases'][0]['results'][0]['note'])->toBe('Boom');

    $xml = simplexml_load_string($this->get("/api/v1/runs/{$run->id}/export?format=junit")->streamedContent());
    expect((string) $xml->testsuite['tests'])->toBe('3')
        ->and((string) $xml->testsuite['failures'])->toBe('1')
        ->and((string) $xml->testsuite['skipped'])->toBe('1')
        ->and((string) $xml->testsuite->testcase[0]->failure)->toBe('Boom');
});

it('handles run case evidence and comments', function () {
    Storage::fake('local');
    config(['telisik.attachments.disk' => 'local']);
    actingAsUser(addMember($this->project, role: 'reporter'));
    $run = runWithCases($this->project, $this->cases->take(1));
    $runCase = $run->runCases()->first();

    $this->postJson("/api/v1/run-cases/{$runCase->id}/attachments", [
        'files' => [UploadedFile::fake()->image('bukti.png')],
    ])->assertCreated();
    $this->postJson("/api/v1/run-cases/{$runCase->id}/comments", ['body' => 'Gagal di Firefox'])->assertCreated();

    $this->getJson("/api/v1/run-cases/{$runCase->id}")
        ->assertJsonCount(1, 'data.attachments')->assertJsonPath('data.comments_count', 1);
    $this->getJson("/api/v1/run-cases/{$runCase->id}/comments")->assertJsonCount(1, 'data');
});

it('enforces roles on runs', function () {
    $run = runWithCases($this->project, $this->cases);
    $runCase = $run->runCases()->first();

    actingAsUser();
    $this->getJson("/api/v1/runs/{$run->id}")->assertForbidden();
    $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'passed'])->assertForbidden();

    $this->project->update(['is_public' => true]);
    $this->getJson("/api/v1/runs/{$run->id}")->assertOk();
    $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'passed'])->assertForbidden();
});
