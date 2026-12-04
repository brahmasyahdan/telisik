<?php

use App\Models\User;
use Illuminate\Support\Facades\Hash;

it('registers the first user as admin and returns a token', function () {
    $response = $this->postJson('/api/v1/auth/register', [
        'name' => 'Budi',
        'email' => 'Budi@Example.com',
        'password' => 'rahasia123',
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.token_type', 'Bearer')
        ->assertJsonPath('data.user.email', 'budi@example.com')
        ->assertJsonPath('data.user.is_admin', true)
        ->assertJsonStructure(['data' => ['token', 'expires_at', 'user' => ['id', 'name', 'avatar_url']]]);

    expect(User::first()->is_admin)->toBeTrue();
});

it('registers subsequent users as regular users', function () {
    User::factory()->admin()->create();

    $this->postJson('/api/v1/auth/register', [
        'name' => 'Sari',
        'email' => 'sari@example.com',
        'password' => 'rahasia123',
    ])->assertCreated()->assertJsonPath('data.user.is_admin', false);
});

it('blocks registration when disabled, except for the first user', function () {
    config(['telisik.allow_registration' => false]);

    $payload = fn (string $email) => ['name' => 'X', 'email' => $email, 'password' => 'rahasia123'];

    $this->postJson('/api/v1/auth/register', $payload('first@example.com'))->assertCreated();
    $this->postJson('/api/v1/auth/register', $payload('second@example.com'))->assertForbidden();
});

it('validates registration input', function () {
    User::factory()->create(['email' => 'ada@example.com']);

    $this->postJson('/api/v1/auth/register', [
        'name' => '',
        'email' => 'ADA@example.com',
        'password' => 'short',
    ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'password']);
});

it('logs in with valid credentials, case-insensitive email', function () {
    User::factory()->create(['email' => 'budi@example.com', 'password' => Hash::make('rahasia123')]);

    $this->postJson('/api/v1/auth/login', ['email' => 'BUDI@example.com', 'password' => 'rahasia123'])
        ->assertOk()
        ->assertJsonStructure(['data' => ['token', 'expires_at', 'user']]);
});

it('rejects invalid credentials', function () {
    User::factory()->create(['email' => 'budi@example.com']);

    $this->postJson('/api/v1/auth/login', ['email' => 'budi@example.com', 'password' => 'salah-total'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');
});

it('returns the current user and logs out by revoking the token', function () {
    $user = User::factory()->create();
    $token = $user->createToken('web')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')
        ->assertOk()->assertJsonPath('data.id', $user->id);

    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertNoContent();

    expect($user->tokens()->count())->toBe(0);
});

it('returns 401 json for unauthenticated requests', function () {
    $this->getJson('/api/v1/auth/me')->assertUnauthorized()->assertJsonStructure(['message']);
    $this->get('/api/v1/auth/me')->assertUnauthorized();
});

it('rejects expired tokens', function () {
    $user = User::factory()->create();
    $token = $user->createToken('web', ['*'], now()->subMinute())->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
});
