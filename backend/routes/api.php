<?php

use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\MeController;
use App\Http\Controllers\Api\V1\MyProjectRolesController;
use App\Http\Controllers\Api\V1\Projects\ProjectController;
use App\Http\Controllers\Api\V1\Projects\ProjectMemberController;
use App\Http\Controllers\Api\V1\Projects\TagController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Telisik REST API v1 — semua route di bawah /api/v1
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->name('v1.')->group(function () {
    Route::get('health', HealthController::class)->name('health');

    // Auth (publik, rate limited)
    Route::middleware('throttle:auth')->prefix('auth')->name('auth.')->group(function () {
        Route::post('register', [AuthController::class, 'register'])->name('register');
        Route::post('login', [AuthController::class, 'login'])->name('login');
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::get('auth/me', [AuthController::class, 'me'])->name('auth.me');

        Route::prefix('me')->name('me.')->controller(MeController::class)->group(function () {
            Route::patch('/', 'update')->name('update');
            Route::put('password', 'updatePassword')->name('password');
            Route::post('avatar', 'updateAvatar')->name('avatar.update');
            Route::delete('avatar', 'destroyAvatar')->name('avatar.destroy');
        });
        Route::get('me/project-roles', MyProjectRolesController::class)->name('me.project-roles');

        Route::get('users/{user}', [UserController::class, 'show'])->name('users.show');

        // M2 — Project, anggota, tag
        Route::apiResource('projects', ProjectController::class);
        Route::scopeBindings()->group(function () {
            Route::get('projects/{project}/members', [ProjectMemberController::class, 'index'])->name('projects.members.index');
            Route::post('projects/{project}/members', [ProjectMemberController::class, 'store'])->name('projects.members.store');
            Route::patch('projects/{project}/members/{member}', [ProjectMemberController::class, 'update'])->name('projects.members.update');
            Route::delete('projects/{project}/members/{member}', [ProjectMemberController::class, 'destroy'])->name('projects.members.destroy');
        });
        Route::get('projects/{project}/member-candidates', [ProjectMemberController::class, 'candidates'])->name('projects.member-candidates');
        Route::get('projects/{project}/tags', [TagController::class, 'index'])->name('projects.tags.index');
        Route::post('projects/{project}/tags', [TagController::class, 'store'])->name('projects.tags.store');
        Route::patch('tags/{tag}', [TagController::class, 'update'])->name('tags.update');
        Route::delete('tags/{tag}', [TagController::class, 'destroy'])->name('tags.destroy');

        Route::middleware('can:admin')->prefix('admin')->name('admin.')->group(function () {
            Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
            Route::patch('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
            Route::post('users/{user}/reset-password', [AdminUserController::class, 'resetPassword'])->name('users.reset-password');
        });
    });
});
