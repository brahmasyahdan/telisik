<?php

use App\Models\AuditLog;
use App\Models\Project;
use App\Models\User;

it('creates a project and makes the creator owner and manager', function () {
    $user = actingAsUser();

    $response = $this->postJson('/api/v1/projects', [
        'name' => 'Aplikasi Kasir',
        'description' => 'Uji regresi kasir',
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.name', 'Aplikasi Kasir')
        ->assertJsonPath('data.slug', 'aplikasi-kasir')
        ->assertJsonPath('data.is_owner', true)
        ->assertJsonPath('data.my_role', 'manager')
        ->assertJsonPath('data.members_count', 1);

    $project = Project::first();
    expect($project->owner_id)->toBe($user->id)
        ->and($project->members()->first()->role->value)->toBe('manager');
});

it('generates unique slugs', function () {
    actingAsUser();

    $this->postJson('/api/v1/projects', ['name' => 'Web'])->assertJsonPath('data.slug', 'web');
    $this->postJson('/api/v1/projects', ['name' => 'Web'])->assertJsonPath('data.slug', 'web-2');
});

it('lists visible projects and only mine with scope=mine', function () {
    $user = actingAsUser();
    $own = Project::factory()->create(['owner_id' => $user->id]);
    $memberOf = Project::factory()->create();
    addMember($memberOf, $user, 'reporter');
    $public = Project::factory()->public()->create();
    Project::factory()->create(); // privat milik orang lain

    $ids = collect($this->getJson('/api/v1/projects')->assertOk()->json('data'))->pluck('id');
    expect($ids)->toContain($own->id, $memberOf->id, $public->id)->toHaveCount(3);

    $mine = collect($this->getJson('/api/v1/projects?scope=mine')->json('data'))->pluck('id');
    expect($mine->sort()->values()->all())->toBe(collect([$own->id, $memberOf->id])->sort()->values()->all());
});

it('hides private projects from non members', function () {
    actingAsUser();
    $project = Project::factory()->create();

    $this->getJson("/api/v1/projects/{$project->id}")->assertForbidden();
});

it('lets admins see every project', function () {
    actingAsAdmin();
    $project = Project::factory()->create();

    $this->getJson("/api/v1/projects/{$project->id}")->assertOk();
    expect($this->getJson('/api/v1/projects')->json('data'))->toHaveCount(1);
});

it('allows managers to update but not developers', function () {
    $project = Project::factory()->create();
    $dev = addMember($project, role: 'developer');
    $manager = addMember($project, role: 'manager');

    actingAsUser($dev);
    $this->patchJson("/api/v1/projects/{$project->id}", ['name' => 'X'])->assertForbidden();

    actingAsUser($manager);
    $this->patchJson("/api/v1/projects/{$project->id}", ['name' => 'Baru', 'public_bugs_enabled' => true])
        ->assertOk()
        ->assertJsonPath('data.name', 'Baru')
        ->assertJsonPath('data.public_bugs_enabled', true);
});

it('only lets the owner delete and soft deletes', function () {
    $project = Project::factory()->create();
    $manager = addMember($project, role: 'manager');

    actingAsUser($manager);
    $this->deleteJson("/api/v1/projects/{$project->id}")->assertForbidden();

    actingAsUser($project->owner);
    $this->deleteJson("/api/v1/projects/{$project->id}")->assertNoContent();

    $this->assertSoftDeleted($project);
});

it('records audit logs for project changes', function () {
    $user = actingAsUser();
    $project = Project::factory()->create(['owner_id' => $user->id, 'name' => 'Lama']);

    $this->patchJson("/api/v1/projects/{$project->id}", ['name' => 'Baru'])->assertOk();

    $log = AuditLog::where('auditable_type', 'project')->where('event', 'updated')->first();
    expect($log)->not->toBeNull()
        ->and($log->user_id)->toBe($user->id)
        ->and($log->project_id)->toBe($project->id)
        ->and($log->old_values)->toBe(['name' => 'Lama'])
        ->and($log->new_values)->toBe(['name' => 'Baru']);
});

it('validates project input', function () {
    actingAsUser();

    $this->postJson('/api/v1/projects', ['name' => ''])->assertJsonValidationErrors('name');
});

it('returns my project roles', function () {
    $user = actingAsUser();
    $own = Project::factory()->create(['owner_id' => $user->id]);
    $other = Project::factory()->create();
    addMember($other, $user, 'reporter');
    User::factory()->create();

    $roles = collect($this->getJson('/api/v1/me/project-roles')->assertOk()->json('data'))->keyBy('project_id');

    expect($roles[$own->id])->toBe(['project_id' => $own->id, 'is_owner' => true, 'role' => 'manager'])
        ->and($roles[$other->id])->toBe(['project_id' => $other->id, 'is_owner' => false, 'role' => 'reporter']);
});
