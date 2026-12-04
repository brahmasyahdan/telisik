<?php

use App\Models\CaseTemplate;
use App\Models\CustomField;
use App\Models\Folder;
use App\Models\Project;
use App\Models\Tag;
use App\Models\TestCase;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id]);
});

it('creates a test case with steps and tags and sanitizes rich text', function () {
    $user = actingAsUser($this->project->owner);
    $tag = Tag::factory()->create(['project_id' => $this->project->id]);

    $response = $this->postJson("/api/v1/folders/{$this->folder->id}/cases", [
        'title' => 'Login valid',
        'external_id' => 'TC-001',
        'description' => '<p>Halo <script>alert(1)</script><strong>dunia</strong></p><img src="x" onerror="alert(1)">',
        'priority' => 'high',
        'type' => 'functional',
        'steps' => [
            ['action' => 'Buka halaman login', 'expected' => 'Form tampil'],
            ['action' => 'Isi kredensial'],
        ],
        'tag_ids' => [$tag->id],
    ])->assertCreated();

    $response->assertJsonPath('data.priority', 'high')
        ->assertJsonPath('data.content_mode', 'steps')
        ->assertJsonPath('data.steps.1.position', 2)
        ->assertJsonPath('data.tags.0.id', $tag->id)
        ->assertJsonPath('data.created_by.id', $user->id);

    $description = $response->json('data.description');
    expect($description)->toContain('<strong>dunia</strong>')
        ->not->toContain('script')
        ->not->toContain('onerror');
});

it('validates enums, unique external id, and foreign tags', function () {
    actingAsUser($this->project->owner);
    TestCase::factory()->inFolder($this->folder)->create(['external_id' => 'TC-1']);
    $foreignTag = Tag::factory()->create();

    $this->postJson("/api/v1/folders/{$this->folder->id}/cases", [
        'title' => 'X', 'external_id' => 'TC-1', 'priority' => 'urgent',
    ])->assertJsonValidationErrors(['external_id', 'priority']);

    $this->postJson("/api/v1/folders/{$this->folder->id}/cases", [
        'title' => 'X', 'tag_ids' => [$foreignTag->id],
    ])->assertJsonValidationErrors('tag_ids');
});

it('updates, replaces steps, and moves a case to another folder', function () {
    actingAsUser($this->project->owner);
    $case = TestCase::factory()->inFolder($this->folder)->create();
    $case->steps()->create(['position' => 1, 'action' => 'lama']);
    $target = Folder::factory()->create(['project_id' => $this->project->id]);

    $this->patchJson("/api/v1/cases/{$case->id}", [
        'title' => 'Judul baru',
        'folder_id' => $target->id,
        'steps' => [['action' => 'satu'], ['action' => 'dua']],
    ])->assertOk()
        ->assertJsonPath('data.title', 'Judul baru')
        ->assertJsonPath('data.folder_id', $target->id)
        ->assertJsonCount(2, 'data.steps')
        ->assertJsonPath('data.steps.0.action', 'satu');

    $foreignFolder = Folder::factory()->create();
    $this->patchJson("/api/v1/cases/{$case->id}", ['folder_id' => $foreignFolder->id])->assertJsonValidationErrors('folder_id');
});

it('filters, searches, and sorts cases in a folder', function () {
    actingAsUser($this->project->owner);
    $child = Folder::factory()->childOf($this->folder)->create();
    $tag = Tag::factory()->create(['project_id' => $this->project->id]);
    TestCase::factory()->inFolder($this->folder)->create(['title' => 'Login sukses', 'priority' => 'low']);
    $critical = TestCase::factory()->inFolder($this->folder)->create(['title' => 'Logout', 'priority' => 'critical']);
    $critical->tags()->attach($tag);
    TestCase::factory()->inFolder($child)->create(['title' => 'Login gagal', 'priority' => 'high']);

    $url = "/api/v1/folders/{$this->folder->id}/cases";
    $this->getJson($url)->assertJsonCount(2, 'data');
    $this->getJson("{$url}?include_subfolders=1&q=login")->assertJsonCount(2, 'data');
    $this->getJson("{$url}?priority[]=critical")->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $critical->id);
    $this->getJson("{$url}?tag_ids[]={$tag->id}")->assertJsonCount(1, 'data');
    $this->getJson("{$url}?include_subfolders=1&sort=priority")
        ->assertJsonPath('data.0.priority', 'critical')
        ->assertJsonPath('data.2.priority', 'low');
    $this->getJson("/api/v1/projects/{$this->project->id}/cases?per_page=2")
        ->assertJsonCount(2, 'data')->assertJsonPath('meta.total', 3);
});

it('duplicates a case with steps and tags', function () {
    actingAsUser($this->project->owner);
    $case = TestCase::factory()->inFolder($this->folder)->create(['title' => 'Asal', 'external_id' => 'TC-9']);
    $case->steps()->create(['position' => 1, 'action' => 'a']);
    $case->tags()->attach(Tag::factory()->create(['project_id' => $this->project->id]));

    $this->postJson("/api/v1/cases/{$case->id}/duplicate")->assertCreated()
        ->assertJsonPath('data.external_id', null)
        ->assertJsonCount(1, 'data.steps')
        ->assertJsonCount(1, 'data.tags');
});

it('runs bulk move, duplicate, and delete', function () {
    actingAsUser($this->project->owner);
    $cases = TestCase::factory()->count(3)->inFolder($this->folder)->create();
    $target = Folder::factory()->create(['project_id' => $this->project->id]);
    $url = "/api/v1/projects/{$this->project->id}/cases/bulk";
    $ids = $cases->pluck('id')->all();

    $this->postJson($url, ['action' => 'move', 'ids' => $ids, 'folder_id' => $target->id])
        ->assertOk()->assertJson(['affected' => 3]);
    expect($target->testCases()->count())->toBe(3);

    $this->postJson($url, ['action' => 'duplicate', 'ids' => $ids])->assertOk();
    expect($target->testCases()->count())->toBe(6);

    $this->postJson($url, ['action' => 'delete', 'ids' => $ids])->assertOk();
    expect($target->testCases()->count())->toBe(3);

    $foreign = TestCase::factory()->create();
    $this->postJson($url, ['action' => 'delete', 'ids' => [$foreign->id]])->assertJsonValidationErrors('ids');
});

it('validates custom field values against the template', function () {
    actingAsUser($this->project->owner);
    $browser = CustomField::forceCreate([
        'project_id' => $this->project->id, 'key' => 'browser', 'label' => 'Browser',
        'type' => 'select', 'options' => ['Chrome', 'Firefox'], 'is_required' => true,
    ]);
    $estimate = CustomField::forceCreate([
        'project_id' => $this->project->id, 'key' => 'estimate', 'label' => 'Estimasi', 'type' => 'number',
    ]);
    $template = CaseTemplate::forceCreate(['project_id' => $this->project->id, 'name' => 'Web', 'is_default' => true]);
    $template->fields()->attach([$browser->id => ['position' => 1], $estimate->id => ['position' => 2]]);
    $url = "/api/v1/folders/{$this->folder->id}/cases";

    // Template default dipakai otomatis; field wajib harus diisi
    $this->postJson($url, ['title' => 'A'])->assertJsonValidationErrors('custom_values.browser');
    $this->postJson($url, ['title' => 'A', 'custom_values' => ['browser' => 'Safari']])
        ->assertJsonValidationErrors('custom_values.browser');

    $this->postJson($url, ['title' => 'A', 'custom_values' => ['browser' => 'Chrome', 'estimate' => '2.5', 'unknown' => 'x']])
        ->assertCreated()
        ->assertJsonPath('data.case_template_id', $template->id)
        ->assertJsonPath('data.custom_values.browser', 'Chrome')
        ->assertJsonPath('data.custom_values.estimate', 2.5)
        ->assertJsonMissingPath('data.custom_values.unknown');

    // Tanpa template: custom_values kosong
    $this->postJson($url, ['title' => 'B', 'case_template_id' => null])->assertCreated()
        ->assertJsonPath('data.custom_values', []);
});

it('enforces roles on test cases', function () {
    $case = TestCase::factory()->inFolder($this->folder)->create();
    $reporter = addMember($this->project, role: 'reporter');
    actingAsUser($reporter);

    $this->getJson("/api/v1/cases/{$case->id}")->assertOk();
    $this->patchJson("/api/v1/cases/{$case->id}", ['title' => 'x'])->assertForbidden();
    $this->deleteJson("/api/v1/cases/{$case->id}")->assertForbidden();

    $developer = addMember($this->project, role: 'developer');
    actingAsUser($developer);
    $this->deleteJson("/api/v1/cases/{$case->id}")->assertNoContent();
    $this->assertSoftDeleted($case);
});
