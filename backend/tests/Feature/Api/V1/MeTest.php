<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

it('updates name and locale', function () {
    actingAsUser();

    $this->patchJson('/api/v1/me', ['name' => 'Nama Baru', 'locale' => 'en'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Nama Baru')
        ->assertJsonPath('data.locale', 'en');
});

it('rejects unsupported locale', function () {
    actingAsUser();

    $this->patchJson('/api/v1/me', ['locale' => 'ja'])->assertJsonValidationErrors('locale');
});

it('changes password with the current password and revokes other tokens', function () {
    $user = User::factory()->create(['password' => Hash::make('lama12345')]);
    $current = $user->createToken('current')->plainTextToken;
    $user->createToken('other');

    $this->withToken($current)->putJson('/api/v1/me/password', [
        'current_password' => 'lama12345',
        'password' => 'baru12345',
    ])->assertNoContent();

    expect(Hash::check('baru12345', $user->fresh()->password))->toBeTrue()
        ->and($user->tokens()->count())->toBe(1);
});

it('refuses password change with a wrong current password', function () {
    actingAsUser(User::factory()->create(['password' => Hash::make('lama12345')]));

    $this->putJson('/api/v1/me/password', [
        'current_password' => 'keliru123',
        'password' => 'baru12345',
    ])->assertJsonValidationErrors('current_password');
});

it('uploads and removes an avatar', function () {
    Storage::fake('public');
    $user = actingAsUser();

    $this->postJson('/api/v1/me/avatar', ['avatar' => UploadedFile::fake()->image('a.png', 64, 64)])
        ->assertOk()
        ->assertJsonPath('data.avatar_url', fn ($url) => is_string($url));

    $path = $user->fresh()->avatar_path;
    Storage::disk('public')->assertExists($path);

    $this->deleteJson('/api/v1/me/avatar')->assertOk()->assertJsonPath('data.avatar_url', null);
    Storage::disk('public')->assertMissing($path);
});

it('rejects non-image avatars', function () {
    Storage::fake('public');
    actingAsUser();

    $this->postJson('/api/v1/me/avatar', ['avatar' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')])
        ->assertJsonValidationErrors('avatar');
});

it('hides email of other users', function () {
    actingAsUser();
    $other = User::factory()->create();

    $this->getJson("/api/v1/users/{$other->id}")
        ->assertOk()
        ->assertJsonMissingPath('data.email')
        ->assertJsonPath('data.name', $other->name);
});

it('limits api requests per user with the configured rate', function () {
    config(['telisik.api_rate_limit' => 3]);
    actingAsUser();

    for ($i = 0; $i < 3; $i++) {
        $this->getJson('/api/v1/me/project-roles')->assertOk()->assertHeader('X-RateLimit-Limit', '3');
    }
    $this->getJson('/api/v1/me/project-roles')->assertTooManyRequests();
});
