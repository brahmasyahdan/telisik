<?php

use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;

beforeEach(function () {
    $this->project = Project::factory()->create();
});

it('creates nested folders and lists them flat with case counts', function () {
    actingAsUser($this->project->owner);

    $root = $this->postJson("/api/v1/projects/{$this->project->id}/folders", ['name' => 'Auth'])
        ->assertCreated()->assertJsonPath('data.position', 1)->json('data');
    $this->postJson("/api/v1/projects/{$this->project->id}/folders", ['name' => 'Login', 'parent_id' => $root['id']])
        ->assertCreated()->assertJsonPath('data.parent_id', $root['id']);
    TestCase::factory()->count(2)->inFolder(Folder::find($root['id']))->create();

    $this->getJson("/api/v1/projects/{$this->project->id}/folders")
        ->assertOk()->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.cases_count', 2);
});

it('rejects a parent folder from another project', function () {
    actingAsUser($this->project->owner);
    $foreign = Folder::factory()->create();

    $this->postJson("/api/v1/projects/{$this->project->id}/folders", ['name' => 'X', 'parent_id' => $foreign->id])
        ->assertJsonValidationErrors('parent_id');
});

it('prevents moving a folder into its own descendant', function () {
    actingAsUser($this->project->owner);
    $parent = Folder::factory()->create(['project_id' => $this->project->id]);
    $child = Folder::factory()->childOf($parent)->create();

    $this->patchJson("/api/v1/folders/{$parent->id}", ['parent_id' => $child->id])->assertJsonValidationErrors('parent_id');
    $this->patchJson("/api/v1/folders/{$parent->id}", ['parent_id' => $parent->id])->assertJsonValidationErrors('parent_id');
    $this->patchJson("/api/v1/folders/{$child->id}", ['parent_id' => null])->assertOk()->assertJsonPath('data.parent_id', null);
});

it('soft deletes a folder with its subfolders and cases', function () {
    actingAsUser($this->project->owner);
    $parent = Folder::factory()->create(['project_id' => $this->project->id]);
    $child = Folder::factory()->childOf($parent)->create();
    $case = TestCase::factory()->inFolder($child)->create();

    $this->deleteJson("/api/v1/folders/{$parent->id}")->assertNoContent();

    $this->assertSoftDeleted($parent);
    $this->assertSoftDeleted($child);
    $this->assertSoftDeleted($case);
});

it('duplicates a folder tree including cases and steps', function () {
    actingAsUser($this->project->owner);
    $parent = Folder::factory()->create(['project_id' => $this->project->id, 'name' => 'Checkout']);
    $child = Folder::factory()->childOf($parent)->create();
    $case = TestCase::factory()->inFolder($child)->create(['external_id' => 'TC-1']);
    $case->steps()->create(['position' => 1, 'action' => '<p>Klik</p>']);

    $copy = $this->postJson("/api/v1/folders/{$parent->id}/duplicate")->assertCreated()->json('data');

    expect($copy['name'])->toStartWith('Checkout (')
        ->and(Folder::where('parent_id', $copy['id'])->count())->toBe(1);
    $copiedCase = TestCase::whereIn('folder_id', Folder::find($copy['id'])->descendantIdsWithSelf())->sole();
    expect($copiedCase->external_id)->toBeNull()
        ->and($copiedCase->steps()->count())->toBe(1);
});

it('only lets developers manage folders', function () {
    $reporter = addMember($this->project, role: 'reporter');
    actingAsUser($reporter);

    $this->getJson("/api/v1/projects/{$this->project->id}/folders")->assertOk();
    $this->postJson("/api/v1/projects/{$this->project->id}/folders", ['name' => 'X'])->assertForbidden();

    actingAsUser();
    $this->getJson("/api/v1/projects/{$this->project->id}/folders")->assertForbidden();
});
