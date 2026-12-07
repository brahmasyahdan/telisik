<?php

use App\Enums\RunCaseStatus;
use App\Models\Bug;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Services\TestRunService;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id]);
    $this->case = TestCase::factory()->create(['project_id' => $this->project->id, 'folder_id' => $this->folder->id, 'title' => 'Login gagal']);
    $this->run = TestRun::factory()->create(['project_id' => $this->project->id]);
    $this->makeRunCase = function (?TestCase $case = null, ?TestRun $run = null): TestRunCase {
        return TestRunCase::create([
            'test_run_id' => ($run ?? $this->run)->id,
            'test_case_id' => ($case ?? $this->case)->id,
        ]);
    };
});

it('links an existing bug to another run case and fills its test case', function () {
    $tester = actingAsUser(addMember($this->project, role: 'reporter'));
    $origin = ($this->makeRunCase)();
    $bug = $this->postJson("/api/v1/run-cases/{$origin->id}/bugs")->assertCreated()->json('data');

    // bug yang sama membuat case gagal lagi di run berikutnya
    $nextRun = TestRun::factory()->create(['project_id' => $this->project->id, 'name' => 'Sprint 8']);
    $again = ($this->makeRunCase)(run: $nextRun);
    $this->postJson("/api/v1/run-cases/{$again->id}/bugs/link", ['bug_id' => $bug['id']])
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $bug['id']);
    // menautkan dua kali tidak menduplikasi
    $this->postJson("/api/v1/run-cases/{$again->id}/bugs/link", ['bug_id' => $bug['id']])->assertOk()->assertJsonCount(1, 'data');

    $this->getJson("/api/v1/run-cases/{$again->id}")->assertJsonPath('data.bugs_count', 1);
    $this->getJson("/api/v1/bugs/{$bug['id']}")
        ->assertJsonCount(2, 'data.linked_run_cases')
        ->assertJsonPath('data.linked_run_cases.0.is_origin', true)
        ->assertJsonPath('data.linked_run_cases.1.run.name', 'Sprint 8')
        ->assertJsonPath('data.linked_run_cases.1.is_origin', false);
    expect(Bug::find($bug['id'])->runCases()->first()->pivot->linked_by)->toBe($tester->id);

    // bug tanpa test case mendapat test case & folder dari run case yang ditautkan
    $manual = Bug::factory()->create(['project_id' => $this->project->id, 'test_case_id' => null, 'folder_id' => null]);
    $this->postJson("/api/v1/run-cases/{$again->id}/bugs/link", ['bug_id' => $manual->id])->assertOk()->assertJsonCount(2, 'data');
    expect($manual->fresh())->test_case_id->toBe($this->case->id)->folder_id->toBe($this->folder->id);
});

it('unlinks bugs except from their origin run case', function () {
    actingAsUser(addMember($this->project, role: 'reporter'));
    $origin = ($this->makeRunCase)();
    $other = ($this->makeRunCase)(TestCase::factory()->create(['project_id' => $this->project->id, 'folder_id' => $this->folder->id]));
    $bugId = $this->postJson("/api/v1/run-cases/{$origin->id}/bugs")->json('data.id');
    $this->postJson("/api/v1/run-cases/{$other->id}/bugs/link", ['bug_id' => $bugId])->assertOk();

    $this->deleteJson("/api/v1/run-cases/{$origin->id}/bugs/{$bugId}")->assertJsonValidationErrors('bug_id');
    $this->deleteJson("/api/v1/run-cases/{$other->id}/bugs/{$bugId}")->assertNoContent();
    $this->deleteJson("/api/v1/run-cases/{$other->id}/bugs/{$bugId}")->assertNotFound();
    $this->getJson("/api/v1/run-cases/{$other->id}/bugs")->assertJsonCount(0, 'data');
    $this->getJson("/api/v1/run-cases/{$origin->id}/bugs")->assertJsonCount(1, 'data');
});

it('rejects links across projects and from non-members', function () {
    $runCase = ($this->makeRunCase)();
    $foreignBug = Bug::factory()->create();
    $bug = Bug::factory()->create(['project_id' => $this->project->id]);

    actingAsUser($this->project->owner);
    $this->postJson("/api/v1/run-cases/{$runCase->id}/bugs/link", ['bug_id' => $foreignBug->id])->assertJsonValidationErrors('bug_id');
    $this->postJson("/api/v1/run-cases/{$runCase->id}/bugs/link", [])->assertJsonValidationErrors('bug_id');

    // project publik: non-anggota boleh melihat tetapi tidak boleh menautkan/membuat bug
    $this->project->update(['is_public' => true]);
    actingAsUser();
    $this->getJson("/api/v1/run-cases/{$runCase->id}/bugs")->assertOk();
    $this->postJson("/api/v1/run-cases/{$runCase->id}/bugs/link", ['bug_id' => $bug->id])->assertForbidden();
    $this->postJson("/api/v1/runs/{$this->run->id}/bugs")->assertForbidden();
});

it('lists bugs of a test case including ones linked through run cases', function () {
    actingAsUser($this->project->owner);
    $direct = Bug::factory()->create(['project_id' => $this->project->id, 'test_case_id' => $this->case->id]);
    $viaRun = Bug::factory()->create(['project_id' => $this->project->id, 'test_case_id' => null]);
    $viaRun->runCases()->attach(($this->makeRunCase)()->id);
    Bug::factory()->create(['project_id' => $this->project->id]);

    $ids = collect($this->getJson("/api/v1/projects/{$this->project->id}/bugs?test_case_id={$this->case->id}")
        ->assertOk()->json('data'))->pluck('id')->sort()->values()->all();
    expect($ids)->toBe([$direct->id, $viaRun->id]);
});

it('creates bugs for failed run cases without bugs in bulk', function () {
    $tester = actingAsUser(addMember($this->project, role: 'reporter'));
    $runs = app(TestRunService::class);
    $caseB = TestCase::factory()->create(['project_id' => $this->project->id, 'folder_id' => $this->folder->id, 'title' => 'Logout gagal']);
    $caseC = TestCase::factory()->create(['project_id' => $this->project->id, 'folder_id' => $this->folder->id]);
    $failedA = ($this->makeRunCase)();
    $failedB = ($this->makeRunCase)($caseB);
    $passed = ($this->makeRunCase)($caseC);
    $runs->recordResult($failedA, RunCaseStatus::Failed, $tester, null, '<p>Error 500</p>');
    $runs->recordResult($failedB, RunCaseStatus::Failed, $tester);
    $runs->recordResult($passed, RunCaseStatus::Passed, $tester);
    $existing = $this->postJson("/api/v1/run-cases/{$failedB->id}/bugs")->json('data.id');

    // tanpa run_case_ids: semua Failed tanpa bug -> hanya A
    $this->postJson("/api/v1/runs/{$this->run->id}/bugs")
        ->assertCreated()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', 'Login gagal')
        ->assertJsonPath('data.0.actual_result', '<p>Error 500</p>')
        ->assertJsonPath('data.0.test_run_case_id', $failedA->id)
        ->assertJsonPath('meta.skipped', 1);

    // run case Passed atau yang sudah punya bug dilewati
    $this->postJson("/api/v1/runs/{$this->run->id}/bugs", ['run_case_ids' => [$failedA->id, $passed->id]])
        ->assertCreated()->assertJsonCount(0, 'data')->assertJsonPath('meta.skipped', 2);
    expect(Bug::where('project_id', $this->project->id)->pluck('id')->all())->toHaveCount(2)->toContain($existing);

    // run case dari run lain ditolak
    $foreign = ($this->makeRunCase)(run: TestRun::factory()->create(['project_id' => $this->project->id]));
    $this->postJson("/api/v1/runs/{$this->run->id}/bugs", ['run_case_ids' => [$foreign->id]])->assertJsonValidationErrors('run_case_ids');
});

it('auto-creates bugs on failure only when the project enables it', function () {
    $tester = addMember($this->project, role: 'reporter');
    $runCase = ($this->makeRunCase)();
    $second = ($this->makeRunCase)(TestCase::factory()->create(['project_id' => $this->project->id, 'folder_id' => $this->folder->id]));

    actingAsUser($tester);
    $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'failed'])
        ->assertCreated()->assertJsonPath('meta.auto_bugs', []);
    expect(Bug::count())->toBe(0);

    // hanya Manager+ yang boleh mengubah pengaturan
    $this->patchJson("/api/v1/projects/{$this->project->id}", ['settings' => ['auto_create_bugs_on_fail' => true]])->assertForbidden();
    actingAsUser($this->project->owner);
    $this->patchJson("/api/v1/projects/{$this->project->id}", ['settings' => ['unknown' => 1]])->assertJsonValidationErrors('settings');
    $this->patchJson("/api/v1/projects/{$this->project->id}", ['settings' => ['auto_create_bugs_on_fail' => true]])
        ->assertOk()->assertJsonPath('data.settings.auto_create_bugs_on_fail', true);
    $this->patchJson("/api/v1/projects/{$this->project->id}", ['name' => 'Ganti nama'])
        ->assertJsonPath('data.settings.auto_create_bugs_on_fail', true);

    actingAsUser($tester);
    $bug = $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'failed', 'note' => '<p>Timeout</p>'])
        ->assertCreated()
        ->assertJsonCount(1, 'meta.auto_bugs')
        ->assertJsonPath('meta.auto_bugs.0.title', 'Login gagal')
        ->json('meta.auto_bugs.0');
    expect(Bug::find($bug['id']))->actual_result->toBe('<p>Timeout</p>')->reporter_id->toBe($tester->id);

    // gagal lagi: sudah punya bug, tidak dibuat ulang; status lain tidak membuat bug
    $this->postJson("/api/v1/run-cases/{$runCase->id}/results", ['status' => 'failed'])->assertJsonPath('meta.auto_bugs', []);
    $this->postJson("/api/v1/run-cases/{$second->id}/results", ['status' => 'blocked'])->assertJsonPath('meta.auto_bugs', []);

    // bulk Failed
    $this->postJson("/api/v1/runs/{$this->run->id}/results", ['run_case_ids' => [$runCase->id, $second->id], 'status' => 'failed'])
        ->assertOk()->assertJsonPath('affected', 2)->assertJsonCount(1, 'auto_bugs')
        ->assertJsonPath('auto_bugs.0.test_run_case_id', $second->id);
    expect(Bug::count())->toBe(2);
});

it('backfills links for bugs created before the link table existed', function () {
    actingAsUser($this->project->owner);
    $runCase = ($this->makeRunCase)();
    $bug = $this->postJson("/api/v1/run-cases/{$runCase->id}/bugs")->json('data');

    expect(DB::table('bug_run_case')->where('bug_id', $bug['id'])->where('test_run_case_id', $runCase->id)->exists())->toBeTrue();
});
