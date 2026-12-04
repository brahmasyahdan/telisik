<?php

namespace App\Support;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Support\Carbon;

class AuthTokenIssuer
{
    /**
     * Terbitkan token Sanctum baru dan bentuk payload respons login.
     *
     * @return array<string, mixed>
     */
    public static function issue(User $user, string $deviceName = 'web'): array
    {
        $minutes = config('sanctum.expiration');
        $expiresAt = $minutes ? Carbon::now()->addMinutes((int) $minutes) : null;

        $token = $user->createToken($deviceName, ['*'], $expiresAt);

        return [
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt?->toIso8601String(),
            'user' => UserResource::self($user),
        ];
    }
}
