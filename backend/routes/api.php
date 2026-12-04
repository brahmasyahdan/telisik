<?php

use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\AttachmentController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CommentController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\MeController;
use App\Http\Controllers\Api\V1\MyProjectRolesController;
use App\Http\Controllers\Api\V1\Projects\ProjectController;
use App\Http\Controllers\Api\V1\Projects\ProjectMemberController;
use App\Http\Controllers\Api\V1\Projects\TagController;
use App\Http\Controllers\Api\V1\TestCases\BulkTestCaseController;
use App\Http\Controllers\Api\V1\TestCases\CaseTemplateController;
use App\Http\Controllers\Api\V1\TestCases\CustomFieldController;
use App\Http\Controllers\Api\V1\TestCases\FolderController;
use App\Http\Controllers\Api\V1\TestCases\TestCaseController;
use App\Http\Controllers\Api\V1\TestCases\TestCaseTransferController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Telisik REST API v1 — semua route di bawah /api/v1
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->name('v1.')->group(function () {
    Route::get('health', HealthController::class)->name('health');

    // File lampiran privat: akses lewat signed URL berumur pendek (tanpa token)
    Route::get('files/{attachment}', [AttachmentController::class, 'file'])
        ->middleware('signed')->name('files.show');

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

        // M3 — Folder, test case, template & custom field, lampiran, komentar
        Route::get('projects/{project}/folders', [FolderController::class, 'index'])->name('projects.folders.index');
        Route::post('projects/{project}/folders', [FolderController::class, 'store'])->name('projects.folders.store');
        Route::get('folders/{folder}', [FolderController::class, 'show'])->name('folders.show');
        Route::patch('folders/{folder}', [FolderController::class, 'update'])->name('folders.update');
        Route::delete('folders/{folder}', [FolderController::class, 'destroy'])->name('folders.destroy');
        Route::post('folders/{folder}/duplicate', [FolderController::class, 'duplicate'])->name('folders.duplicate');

        Route::get('folders/{folder}/cases', [TestCaseController::class, 'index'])->name('folders.cases.index');
        Route::post('folders/{folder}/cases', [TestCaseController::class, 'store'])->name('folders.cases.store');
        Route::post('folders/{folder}/cases/import', [TestCaseTransferController::class, 'import'])->name('folders.cases.import');
        Route::get('folders/{folder}/cases/export', [TestCaseTransferController::class, 'export'])->name('folders.cases.export');
        Route::get('test-cases/csv-template', [TestCaseTransferController::class, 'template'])->name('cases.csv-template');
        Route::get('projects/{project}/cases', [TestCaseController::class, 'projectIndex'])->name('projects.cases.index');
        Route::post('projects/{project}/cases/bulk', BulkTestCaseController::class)->name('projects.cases.bulk');
        Route::get('cases/{testCase}', [TestCaseController::class, 'show'])->name('cases.show');
        Route::patch('cases/{testCase}', [TestCaseController::class, 'update'])->name('cases.update');
        Route::delete('cases/{testCase}', [TestCaseController::class, 'destroy'])->name('cases.destroy');
        Route::post('cases/{testCase}/duplicate', [TestCaseController::class, 'duplicate'])->name('cases.duplicate');

        Route::post('cases/{testCase}/attachments', [AttachmentController::class, 'storeForCase'])->name('cases.attachments.store');
        Route::get('attachments/{attachment}/url', [AttachmentController::class, 'url'])->name('attachments.url');
        Route::delete('attachments/{attachment}', [AttachmentController::class, 'destroy'])->name('attachments.destroy');

        Route::get('cases/{testCase}/comments', [CommentController::class, 'indexForCase'])->name('cases.comments.index');
        Route::post('cases/{testCase}/comments', [CommentController::class, 'storeForCase'])->name('cases.comments.store');
        Route::patch('comments/{comment}', [CommentController::class, 'update'])->name('comments.update');
        Route::delete('comments/{comment}', [CommentController::class, 'destroy'])->name('comments.destroy');

        Route::get('projects/{project}/custom-fields', [CustomFieldController::class, 'index'])->name('projects.custom-fields.index');
        Route::post('projects/{project}/custom-fields', [CustomFieldController::class, 'store'])->name('projects.custom-fields.store');
        Route::patch('custom-fields/{customField}', [CustomFieldController::class, 'update'])->name('custom-fields.update');
        Route::delete('custom-fields/{customField}', [CustomFieldController::class, 'destroy'])->name('custom-fields.destroy');

        Route::get('projects/{project}/case-templates', [CaseTemplateController::class, 'index'])->name('projects.case-templates.index');
        Route::post('projects/{project}/case-templates', [CaseTemplateController::class, 'store'])->name('projects.case-templates.store');
        Route::patch('case-templates/{caseTemplate}', [CaseTemplateController::class, 'update'])->name('case-templates.update');
        Route::delete('case-templates/{caseTemplate}', [CaseTemplateController::class, 'destroy'])->name('case-templates.destroy');

        Route::middleware('can:admin')->prefix('admin')->name('admin.')->group(function () {
            Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
            Route::patch('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
            Route::post('users/{user}/reset-password', [AdminUserController::class, 'resetPassword'])->name('users.reset-password');
        });
    });
});
