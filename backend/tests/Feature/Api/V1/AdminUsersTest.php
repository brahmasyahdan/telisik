<?php

use App\Models\User;
use Illuminate\Support\Facades\Hash;

it('forbids non-admins', function () {
    actingAsUser();

    $this->getJson('/api/v1/admin/users')->assertForbidden();
});

it('lists and searches users', function () {
    actingAsAdmin();
    User::factory()->create(['name' => 'Rina Tester']);
    User::factory()->count(3)->create();

    $this->getJson('/api/v1/admin/users')->assertOk()->assertJsonCount(5, 'data')->assertJsonStructure(['meta', 'links']);
    $this->getJson('/api/v1/admin/users?q=rina')->assertOk()->assertJsonCount(1, 'data');
});

it('promotes a user to admin', function () {
    actingAsAdmin();
    $user = User::factory()->create();

    $this->patchJson("/api/v1/admin/users/{$user->id}", ['is_admin' => true])
        ->assertOk()->assertJsonPath('data.is_admin', true);
});

it('keeps at least one admin', function () {
    $admin = actingAsAdmin();

    $this->patchJson("/api/v1/admin/users/{$admin->id}", ['is_admin' => false])
        ->assertJsonValidationErrors('is_admin');
});

it('resets a user password and revokes their tokens', function () {
    actingAsAdmin();
    $user = User::factory()->create();
    $user->createToken('web');

    $this->postJson("/api/v1/admin/users/{$user->id}/reset-password", ['password' => 'reset12345'])
        ->assertNoContent();

    expect(Hash::check('reset12345', $user->fresh()->password))->toBeTrue()
        ->and($user->tokens()->count())->toBe(0);
});
