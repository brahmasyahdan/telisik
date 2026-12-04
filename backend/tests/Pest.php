<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

pest()->extend(TestCase::class)->in('Unit');

/**
 * Login sebagai user (dibuat bila tidak diberikan) memakai token Sanctum.
 */
function actingAsUser(?User $user = null, array $abilities = ['*']): User
{
    $user ??= User::factory()->create();
    Sanctum::actingAs($user, $abilities);

    return $user;
}

function actingAsAdmin(): User
{
    return actingAsUser(User::factory()->admin()->create());
}
