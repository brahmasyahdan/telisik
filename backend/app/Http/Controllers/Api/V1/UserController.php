<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;

/**
 * @group Akun
 */
class UserController extends Controller
{
    /**
     * Profil publik user (nama & avatar).
     */
    public function show(User $user): UserResource
    {
        return new UserResource($user);
    }
}
