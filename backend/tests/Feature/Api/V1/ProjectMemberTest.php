<?php

use App\Models\Project;
use App\Models\User;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->owner = $this->project->owner;
});

it('lists members including the owner', function () {
    addMember($this->project, role: 'reporter');
    actingAsUser($this->owner);

    $this->getJson("/api/v1/projects/{$this->project->id}/members")
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.is_owner', true)
        ->assertJsonPath('data.0.role', 'manager')
        ->assertJsonPath('data.0.user.email', $this->owner->email);
});

it('hides member emails from non managers', function () {
    $reporter = addMember($this->project, role: 'reporter');
    actingAsUser($reporter);

    $this->getJson("/api/v1/projects/{$this->project->id}/members")
        ->assertOk()
        ->assertJsonMissingPath('data.0.user.email');
});

it('adds, updates, and removes members as manager', function () {
    actingAsUser($this->owner);
    $user = User::factory()->create();

    $memberId = $this->postJson("/api/v1/projects/{$this->project->id}/members", ['user_id' => $user->id, 'role' => 'developer'])
        ->assertCreated()
        ->assertJsonPath('data.role', 'developer')
        ->json('data.id');

    $this->postJson("/api/v1/projects/{$this->project->id}/members", ['user_id' => $user->id, 'role' => 'developer'])
        ->assertJsonValidationErrors('user_id');

    $this->patchJson("/api/v1/projects/{$this->project->id}/members/{$memberId}", ['role' => 'reporter'])
        ->assertOk()->assertJsonPath('data.role', 'reporter');

    $this->deleteJson("/api/v1/projects/{$this->project->id}/members/{$memberId}")->assertNoContent();
    expect($this->project->members()->count())->toBe(1);
});

it('rejects invalid roles', function () {
    actingAsUser($this->owner);

    $this->postJson("/api/v1/projects/{$this->project->id}/members", ['user_id' => User::factory()->create()->id, 'role' => 'boss'])
        ->assertJsonValidationErrors('role');
});

it('protects the owner membership', function () {
    actingAsUser($this->owner);
    $ownerMember = $this->project->members()->where('user_id', $this->owner->id)->first();

    $this->patchJson("/api/v1/projects/{$this->project->id}/members/{$ownerMember->id}", ['role' => 'reporter'])
        ->assertJsonValidationErrors('member');
    $this->deleteJson("/api/v1/projects/{$this->project->id}/members/{$ownerMember->id}")
        ->assertJsonValidationErrors('member');
});

it('forbids developers from managing members', function () {
    $dev = addMember($this->project, role: 'developer');
    actingAsUser($dev);

    $this->postJson("/api/v1/projects/{$this->project->id}/members", ['user_id' => User::factory()->create()->id, 'role' => 'reporter'])
        ->assertForbidden();
});

it('scopes member routes to the project', function () {
    actingAsUser($this->owner);
    $otherProject = Project::factory()->create();
    $foreign = $otherProject->members()->first();

    $this->patchJson("/api/v1/projects/{$this->project->id}/members/{$foreign->id}", ['role' => 'reporter'])
        ->assertNotFound();
});

it('searches member candidates excluding existing members', function () {
    actingAsUser($this->owner);
    $budi = User::factory()->create(['name' => 'Budi Santoso']);
    $existing = User::factory()->create(['name' => 'Budi Member']);
    addMember($this->project, $existing, 'reporter');

    $this->getJson("/api/v1/projects/{$this->project->id}/member-candidates?q=budi")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $budi->id)
        ->assertJsonPath('data.0.email', $budi->email);

    $this->getJson("/api/v1/projects/{$this->project->id}/member-candidates?q=b")->assertJsonCount(0, 'data');
});
