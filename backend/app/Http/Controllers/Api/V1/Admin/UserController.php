<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ResetPasswordRequest;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * @group Admin
 */
class UserController extends Controller
{
    /**
     * Daftar semua user.
     *
     * @queryParam q string Cari nama atau email. Example: budi
     * @queryParam per_page integer Jumlah per halaman (maks 100). Example: 20
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $users = User::query()
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = '%'.addcslashes($request->string('q')->value(), '%_\\').'%';
                $query->where(fn ($q) => $q->whereLike('name', $term)->orWhereLike('email', $term));
            })
            ->orderBy('id')
            ->paginate(min((int) $request->integer('per_page', 20), 100));

        return UserResource::collection($users);
    }

    /**
     * Ubah nama atau status admin user.
     */
    public function update(UpdateUserRequest $request, User $user): UserResource
    {
        if ($request->has('is_admin') && ! $request->boolean('is_admin') && $user->is_admin) {
            if (User::where('is_admin', true)->count() <= 1) {
                throw ValidationException::withMessages([
                    'is_admin' => [__('Minimal harus ada satu admin.')],
                ]);
            }
        }

        $user->forceFill($request->validated())->save();

        return new UserResource($user);
    }

    /**
     * Reset password user. Semua token user dicabut.
     */
    public function resetPassword(ResetPasswordRequest $request, User $user): Response
    {
        $user->forceFill(['password' => $request->input('password')])->save();
        $user->tokens()->delete();

        return response()->noContent();
    }
}
