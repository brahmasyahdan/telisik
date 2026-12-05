<?php

use App\Enums\RunCaseStatus;
use App\Models\Attachment;
use App\Models\AuditLog;
use App\Models\Bug;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Models\User;
use App\Services\AttachmentService;
use App\Services\TestRunService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id]);
});

it('creates bugs with per-project numbering and sanitized rich text', function () {
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $dev = addMember($this->project, role: 'developer');

    $first = $this->postJson("/api/v1/projects/{$this->project->id}/bugs", [
        'title' => 'Tombol simpan tidak merespons',
        'description' => '<p>Halo<script>alert(1)</script></p>',
        'steps_to_reproduce' => '<ol><li>Buka form</li></ol>',
        'severity' => 'critical',
        'priority' => 'high',
        'environment' => 'Chrome 120 / staging',
        'assignee_id' => $dev->id,
        'folder_id' => $this->folder->id,
    ])->assertCreated()
        ->assertJsonPath('data.number', 1)
        ->assertJsonPath('data.status', 'open')
        ->assertJsonPath('data.severity', 'critical')
        ->assertJsonPath('data.description', '<p>Halo</p>')
        ->assertJsonPath('data.reporter.id', $reporter->id)
        ->assertJsonPath('data.assignee.id', $dev->id)
        ->assertJsonPath('data.folder.name', $this->folder->name)
        ->assertJsonPath('data.is_public', false)
        ->json('data');

    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['title' => 'Kedua'])
        ->assertCreated()->assertJsonPath('data.number', 2)->assertJsonPath('data.severity', 'major');

    // nomor dihitung per project dan tidak dipakai ulang setelah bug dihapus
    Bug::find($first['id'])->delete();
    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['title' => 'Ketiga'])->assertJsonPath('data.number', 3);
    expect(Bug::factory()->create()->number)->toBe(1);

    expect(AuditLog::where('auditable_type', 'bug')->where('event', 'created')->count())->toBe(4);
});

it('validates bug relations belong to the project', function () {
    actingAsUser($this->project->owner);
    $outsider = User::factory()->create();
    $foreignFolder = Folder::factory()->create();

    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['title' => 'x', 'assignee_id' => $outsider->id])
        ->assertJsonValidationErrors('assignee_id');
    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['title' => 'x', 'folder_id' => $foreignFolder->id])
        ->assertJsonValidationErrors('folder_id');
    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['severity' => 'blocker'])
        ->assertJsonValidationErrors(['title', 'severity']);
});

it('enforces role permissions on bugs', function () {
    $bug = Bug::factory()->create(['project_id' => $this->project->id]);

    // bukan anggota (project privat)
    actingAsUser();
    $this->getJson("/api/v1/bugs/{$bug->id}")->assertForbidden();
    $this->getJson("/api/v1/projects/{$this->project->id}/bugs")->assertForbidden();

    // Reporter boleh membuat dan mengubah status, tapi tidak boleh mempublikasikan
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $this->patchJson("/api/v1/bugs/{$bug->id}", ['status' => 'in_progress'])->assertOk();
    $this->patchJson("/api/v1/bugs/{$bug->id}", ['is_public' => true])->assertForbidden();
    $this->patchJson("/api/v1/bugs/{$bug->id}", ['public_summary' => 'Ringkasan'])->assertForbidden();
    $this->patchJson("/api/v1/bugs/{$bug->id}", ['is_public' => false, 'title' => 'Judul baru'])->assertOk();
    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['title' => 'x', 'is_public' => true])->assertForbidden();

    // hanya pelapor atau Manager+ yang boleh menghapus
    $this->deleteJson("/api/v1/bugs/{$bug->id}")->assertForbidden();
    $own = Bug::factory()->create(['project_id' => $this->project->id, 'reporter_id' => $reporter->id]);
    $this->deleteJson("/api/v1/bugs/{$own->id}")->assertNoContent();
    $this->getJson("/api/v1/bugs/{$own->id}")->assertNotFound();

    actingAsUser(addMember($this->project, role: 'manager'));
    $this->patchJson("/api/v1/bugs/{$bug->id}", ['is_public' => true, 'public_summary' => '  Ringkasan aman  '])
        ->assertOk()->assertJsonPath('data.is_public', true)->assertJsonPath('data.public_summary', 'Ringkasan aman');
    $this->deleteJson("/api/v1/bugs/{$bug->id}")->assertNoContent();
});

it('tracks resolved and closed timestamps from status', function () {
    actingAsUser($this->project->owner);
    $bug = Bug::factory()->create(['project_id' => $this->project->id]);

    $resolved = $this->patchJson("/api/v1/bugs/{$bug->id}", ['status' => 'resolved'])->assertOk()->json('data');
    expect($resolved['resolved_at'])->not->toBeNull()->and($resolved['closed_at'])->toBeNull();

    $closed = $this->patchJson("/api/v1/bugs/{$bug->id}", ['status' => 'closed'])->json('data');
    expect($closed['resolved_at'])->toBe($resolved['resolved_at'])->and($closed['closed_at'])->not->toBeNull();

    $this->patchJson("/api/v1/bugs/{$bug->id}", ['status' => 'reopened'])
        ->assertJsonPath('data.resolved_at', null)->assertJsonPath('data.closed_at', null);
});

it('filters, searches and sorts bugs', function () {
    actingAsUser($this->project->owner);
    $dev = addMember($this->project, role: 'developer');
    $make = fn (array $attrs) => Bug::factory()->create(['project_id' => $this->project->id] + $attrs);
    $a = $make(['title' => 'Crash saat login', 'severity' => 'critical', 'status' => 'open', 'assignee_id' => $dev->id]);
    $b = $make(['title' => 'Typo label', 'severity' => 'trivial', 'status' => 'closed', 'is_public' => true]);
    $c = $make(['title' => 'Lambat memuat', 'severity' => 'minor', 'status' => 'reopened', 'description' => '<p>dashboard pembayaran</p>']);
    $url = "/api/v1/projects/{$this->project->id}/bugs";
    $ids = fn ($response) => collect($response->assertOk()->json('data'))->pluck('id')->all();

    expect($ids($this->getJson($url)))->toBe([$c->id, $b->id, $a->id])
        ->and($ids($this->getJson("{$url}?sort=severity")))->toBe([$a->id, $c->id, $b->id])
        ->and($ids($this->getJson("{$url}?status[]=active")))->toBe([$c->id, $a->id])
        ->and($ids($this->getJson("{$url}?severity[]=trivial&severity[]=minor")))->toBe([$c->id, $b->id])
        ->and($ids($this->getJson("{$url}?assignee_id={$dev->id}")))->toBe([$a->id])
        ->and($ids($this->getJson("{$url}?assignee_id=0")))->toBe([$c->id, $b->id])
        ->and($ids($this->getJson("{$url}?is_public=1")))->toBe([$b->id])
        ->and($ids($this->getJson("{$url}?q=crash")))->toBe([$a->id])
        ->and($ids($this->getJson("{$url}?q=pembayaran")))->toBe([$c->id])
        ->and($ids($this->getJson("{$url}?q=%23{$b->number}")))->toBe([$b->id]);

    $this->getJson("{$url}?sort=title")->assertJsonValidationErrors('sort');
});

it('drafts and creates a bug from a failed run case with evidence', function () {
    Storage::fake('local');
    $tester = actingAsUser(addMember($this->project, role: 'reporter'));
    $case = TestCase::factory()->inFolder($this->folder)->create(['title' => 'Login gagal', 'priority' => 'high', 'preconditions' => '<p>User terdaftar</p>']);
    $case->steps()->createMany([
        ['position' => 1, 'action' => '<p>Isi password salah</p>', 'expected' => '<p>Muncul pesan</p>'],
        ['position' => 2, 'action' => '<p>Klik masuk</p>', 'expected' => null],
    ]);
    $run = TestRun::factory()->create(['project_id' => $this->project->id, 'name' => 'Sprint 7']);
    $runCase = TestRunCase::create(['test_run_id' => $run->id, 'test_case_id' => $case->id, 'parameters' => ['browser' => 'firefox']]);
    app(TestRunService::class)->recordResult($runCase, RunCaseStatus::Failed, $tester, 30, '<p>Error 500</p>');
    app(TestRunService::class)->recordResult($runCase, RunCaseStatus::Retest, $tester);
    app(AttachmentService::class)->store($runCase, UploadedFile::fake()->image('bukti.png'), $tester);

    $this->getJson("/api/v1/run-cases/{$runCase->id}/bugs/draft")
        ->assertOk()
        ->assertJsonPath('data.title', 'Login gagal')
        ->assertJsonPath('data.severity', 'major')
        ->assertJsonPath('data.priority', 'high')
        ->assertJsonPath('data.actual_result', '<p>Error 500</p>')
        ->assertJsonPath('data.steps_to_reproduce', '<p>User terdaftar</p><ol><li><p>Isi password salah</p></li><li><p>Klik masuk</p></li></ol>')
        ->assertJsonPath('data.expected_result', '<ol><li><p>Muncul pesan</p></li><li></li></ol>')
        ->assertJsonPath('data.environment', 'browser=firefox')
        ->assertJsonPath('data.attachments_count', 1);

    $bug = $this->postJson("/api/v1/run-cases/{$runCase->id}/bugs", ['severity' => 'critical'])
        ->assertCreated()
        ->assertJsonPath('data.title', 'Login gagal')
        ->assertJsonPath('data.severity', 'critical')
        ->assertJsonPath('data.test_case.id', $case->id)
        ->assertJsonPath('data.folder_id', $this->folder->id)
        ->assertJsonPath('data.run_case.id', $runCase->id)
        ->assertJsonPath('data.run_case.run.name', 'Sprint 7')
        ->assertJsonPath('data.attachments.0.original_name', 'bukti.png')
        ->json('data');

    // lampiran disalin (file terpisah), bukan dipindah
    $copy = Attachment::where('attachable_type', 'bug')->where('attachable_id', $bug['id'])->first();
    Storage::disk('local')->assertExists($copy->path);
    expect($runCase->attachments()->count())->toBe(1);

    $this->postJson("/api/v1/run-cases/{$runCase->id}/bugs", ['title' => 'Tanpa bukti', 'copy_attachments' => false])
        ->assertCreated()->assertJsonPath('data.attachments', []);

    $this->getJson("/api/v1/run-cases/{$runCase->id}/bugs")->assertOk()->assertJsonCount(2, 'data');
    $this->getJson("/api/v1/run-cases/{$runCase->id}")->assertJsonPath('data.bugs_count', 2);
    $this->getJson("/api/v1/projects/{$this->project->id}/bugs?test_case_id={$case->id}")->assertJsonCount(2, 'data');

    // run yang sudah dihapus tetap tampil sebagai sumber bug
    $run->delete();
    $this->getJson("/api/v1/bugs/{$bug['id']}")->assertOk()->assertJsonPath('data.run_case.run.is_deleted', true);
    $this->postJson("/api/v1/projects/{$this->project->id}/bugs", ['title' => 'x', 'copy_attachments' => true])
        ->assertJsonValidationErrors('copy_attachments');
});

it('manages bug attachments and comments', function () {
    Storage::fake('local');
    $user = actingAsUser(addMember($this->project, role: 'reporter'));
    $bug = Bug::factory()->create(['project_id' => $this->project->id]);

    $this->post("/api/v1/bugs/{$bug->id}/attachments", ['files' => [UploadedFile::fake()->create('log.txt', 2, 'text/plain')]], ['Accept' => 'application/json'])
        ->assertCreated()->assertJsonPath('data.0.original_name', 'log.txt');
    $this->getJson("/api/v1/bugs/{$bug->id}/attachments")->assertOk()->assertJsonCount(1, 'data');

    $this->postJson("/api/v1/bugs/{$bug->id}/comments", ['body' => '<p>Sudah dicek di staging</p>'])
        ->assertCreated()->assertJsonPath('data.user.id', $user->id);
    $this->getJson("/api/v1/bugs/{$bug->id}/comments")->assertOk()->assertJsonCount(1, 'data');
    $this->getJson("/api/v1/bugs/{$bug->id}")->assertJsonPath('data.comments_count', 1)->assertJsonPath('data.attachments_count', 1);
});

it('summarizes bugs on the project dashboard', function () {
    actingAsUser($this->project->owner);
    Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'critical', 'status' => 'open']);
    Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'minor', 'status' => 'in_progress']);
    Bug::factory()->create(['project_id' => $this->project->id, 'severity' => 'critical', 'status' => 'closed']);

    $this->getJson("/api/v1/projects/{$this->project->id}/dashboard")
        ->assertOk()
        ->assertJsonPath('bugs.total', 3)
        ->assertJsonPath('bugs.active', 2)
        ->assertJsonPath('bugs.by_status.closed', 1)
        ->assertJsonPath('bugs.active_by_severity.critical', 1)
        ->assertJsonPath('bugs.active_by_severity.minor', 1);
});
