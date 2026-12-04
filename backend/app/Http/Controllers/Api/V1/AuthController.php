<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\AuthTokenIssuer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * @group Auth
 */
class AuthController extends Controller
{
    /**
     * Registrasi akun baru. User pertama otomatis menjadi Admin.
     *
     * @unauthenticated
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = DB::transaction(function () use ($request) {
            // Kunci tabel agar dua registrasi bersamaan tidak sama-sama menjadi admin pertama.
            DB::statement('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');

            $isFirstUser = ! User::withTrashed()->exists();

            abort_unless($isFirstUser || config('telisik.allow_registration'), Response::HTTP_FORBIDDEN, __('Registrasi dinonaktifkan.'));

            $user = new User($request->safe()->only(['name', 'email', 'password', 'locale']));
            $user->is_admin = $isFirstUser;
            $user->save();

            return $user;
        });

        return response()->json(['data' => AuthTokenIssuer::issue($user)], Response::HTTP_CREATED);
    }

    /**
     * Login dengan email dan password.
     *
     * @unauthenticated
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', mb_strtolower(trim($request->input('email'))))->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            throw ValidationException::withMessages([
                'email' => [__('auth.failed')],
            ]);
        }

        return response()->json([
            'data' => AuthTokenIssuer::issue($user, $request->input('device_name', 'web')),
        ]);
    }

    /**
     * Logout: cabut token yang sedang dipakai.
     */
    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->noContent();
    }

    /**
     * Data user yang sedang login.
     */
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }
}
