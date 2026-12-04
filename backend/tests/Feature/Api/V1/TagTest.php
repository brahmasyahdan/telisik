<?php

use App\Models\Project;
use App\Models\Tag;

beforeEach(function () {
    $this->project = Project::factory()->create();
});

it('creates tags with case-insensitive uniqueness per project', function () {
    actingAsUser($this->project->owner);

    $this->postJson("/api/v1/projects/{$this->project->id}/tags", ['name' => ' Smoke '])
        ->assertCreated()->assertJsonPath('data.name', 'Smoke');
    $this->postJson("/api/v1/projects/{$this->project->id}/tags", ['name' => 'smoke'])
        ->assertJsonValidationErrors('name');

    // Nama sama di project lain boleh
    $other = Project::factory()->create();
    actingAsUser($other->owner);
    $this->postJson("/api/v1/projects/{$other->id}/tags", ['name' => 'smoke'])->assertCreated();
});

it('lists, renames, and deletes tags', function () {
    actingAsUser($this->project->owner);
    $tag = Tag::factory()->create(['project_id' => $this->project->id, 'name' => 'login']);
    Tag::factory()->create(['project_id' => $this->project->id, 'name' => 'api']);

    $this->getJson("/api/v1/projects/{$this->project->id}/tags")
        ->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.name', 'api');

    $this->patchJson("/api/v1/tags/{$tag->id}", ['name' => 'Login'])->assertOk()->assertJsonPath('data.name', 'Login');
    $this->deleteJson("/api/v1/tags/{$tag->id}")->assertNoContent();
    $this->assertModelMissing($tag);
});

it('requires developer role to manage tags but reporters can read', function () {
    $reporter = addMember($this->project, role: 'reporter');
    actingAsUser($reporter);

    $this->getJson("/api/v1/projects/{$this->project->id}/tags")->assertOk();
    $this->postJson("/api/v1/projects/{$this->project->id}/tags", ['name' => 'x'])->assertForbidden();
});
