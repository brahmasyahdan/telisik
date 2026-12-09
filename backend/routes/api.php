<?php

use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\AttachmentController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\Bugs\BugController;
use App\Http\Controllers\Api\V1\CommentController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\Integrations\ExternalIssueLinkController;
use App\Http\Controllers\Api\V1\Integrations\JiraIntegrationController;
use App\Http\Controllers\Api\V1\MeController;
use App\Http\Controllers\Api\V1\MyProjectRolesController;
use App\Http\Controllers\Api\V1\Projects\DashboardController;
use App\Http\Controllers\Api\V1\Projects\ProjectController;
use App\Http\Controllers\Api\V1\Projects\ProjectMemberController;
use App\Http\Controllers\Api\V1\Projects\TagController;
use App\Http\Controllers\Api\V1\Public\PublicBugController;
use App\Http\Controllers\Api\V1\Reports\ReportController;
use App\Http\Controllers\Api\V1\Reports\SavedReportController;
use App\Http\Controllers\Api\V1\Sessions\ExploratorySessionController;
use App\Http\Controllers\Api\V1\Sessions\SessionEntryController;
use App\Http\Controllers\Api\V1\TestCases\BulkTestCaseController;
use App\Http\Controllers\Api\V1\TestCases\CaseTemplateController;
use App\Http\Controllers\Api\V1\TestCases\CustomFieldController;
use App\Http\Controllers\Api\V1\TestCases\FolderController;
use App\Http\Controllers\Api\V1\TestCases\TestCaseController;
use App\Http\Controllers\Api\V1\TestCases\TestCaseTransferController;
use App\Http\Controllers\Api\V1\TestRuns\TestRunCaseController;
use App\Http\Controllers\Api\V1\TestRuns\TestRunController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\Webhooks\JiraWebhookController;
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

    // Webhook issue tracker (tanpa token; diverifikasi dengan secret koneksi)
    Route::post('webhooks/jira/{connection}', JiraWebhookController::class)
        ->middleware('throttle:webhooks')->name('webhooks.jira');

    // M7 — Halaman bug publik (tanpa login, rate limited, di-cache)
    Route::middleware('throttle:public')->prefix('public/projects/{slug}')->name('public.')->group(function () {
        Route::get('/', [PublicBugController::class, 'project'])->name('projects.show');
        Route::get('bugs', [PublicBugController::class, 'index'])->name('bugs.index');
        Route::get('bugs/{number}', [PublicBugController::class, 'show'])->whereNumber('number')->name('bugs.show');
    });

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

        // M4 — Test run & dashboard
        Route::get('projects/{project}/dashboard', DashboardController::class)->name('projects.dashboard');
        Route::get('projects/{project}/runs', [TestRunController::class, 'index'])->name('projects.runs.index');
        Route::post('projects/{project}/runs', [TestRunController::class, 'store'])->name('projects.runs.store');
        Route::get('runs/{run}', [TestRunController::class, 'show'])->name('runs.show');
        Route::patch('runs/{run}', [TestRunController::class, 'update'])->name('runs.update');
        Route::delete('runs/{run}', [TestRunController::class, 'destroy'])->name('runs.destroy');
        Route::get('runs/{run}/progress', [TestRunController::class, 'progress'])->name('runs.progress');
        Route::get('runs/{run}/export', [TestRunController::class, 'export'])->name('runs.export');
        Route::get('runs/{run}/cases', [TestRunCaseController::class, 'index'])->name('runs.cases.index');
        Route::put('runs/{run}/cases', [TestRunCaseController::class, 'sync'])->name('runs.cases.sync');
        Route::patch('runs/{run}/cases/assignee', [TestRunCaseController::class, 'assign'])->name('runs.cases.assign');
        Route::post('runs/{run}/results', [TestRunCaseController::class, 'bulkResults'])->name('runs.results.bulk');
        Route::get('run-cases/{runCase}', [TestRunCaseController::class, 'show'])->name('run-cases.show');
        Route::get('run-cases/{runCase}/results', [TestRunCaseController::class, 'results'])->name('run-cases.results.index');
        Route::post('run-cases/{runCase}/results', [TestRunCaseController::class, 'storeResult'])->name('run-cases.results.store');
        Route::post('run-cases/{runCase}/attachments', [AttachmentController::class, 'storeForRunCase'])->name('run-cases.attachments.store');
        Route::get('run-cases/{runCase}/comments', [CommentController::class, 'indexForRunCase'])->name('run-cases.comments.index');
        Route::post('run-cases/{runCase}/comments', [CommentController::class, 'storeForRunCase'])->name('run-cases.comments.store');
        Route::get('cases/{testCase}/history', [TestRunCaseController::class, 'caseHistory'])->name('cases.history');

        // M5 — Bug
        Route::get('projects/{project}/bugs', [BugController::class, 'index'])->name('projects.bugs.index');
        Route::post('projects/{project}/bugs', [BugController::class, 'store'])->name('projects.bugs.store');
        Route::get('bugs/{bug}', [BugController::class, 'show'])->name('bugs.show');
        Route::patch('bugs/{bug}', [BugController::class, 'update'])->name('bugs.update');
        Route::delete('bugs/{bug}', [BugController::class, 'destroy'])->name('bugs.destroy');
        Route::get('bugs/{bug}/attachments', [AttachmentController::class, 'indexForBug'])->name('bugs.attachments.index');
        Route::post('bugs/{bug}/attachments', [AttachmentController::class, 'storeForBug'])->name('bugs.attachments.store');
        Route::get('bugs/{bug}/comments', [CommentController::class, 'indexForBug'])->name('bugs.comments.index');
        Route::post('bugs/{bug}/comments', [CommentController::class, 'storeForBug'])->name('bugs.comments.store');
        Route::get('run-cases/{runCase}/bugs', [BugController::class, 'indexForRunCase'])->name('run-cases.bugs.index');
        Route::get('run-cases/{runCase}/bugs/draft', [BugController::class, 'draftFromRunCase'])->name('run-cases.bugs.draft');
        Route::post('run-cases/{runCase}/bugs', [BugController::class, 'storeFromRunCase'])->name('run-cases.bugs.store');
        Route::post('run-cases/{runCase}/bugs/link', [BugController::class, 'link'])->name('run-cases.bugs.link');
        Route::delete('run-cases/{runCase}/bugs/{bug}', [BugController::class, 'unlink'])->name('run-cases.bugs.unlink');
        Route::post('runs/{run}/bugs', [BugController::class, 'storeForFailures'])->name('runs.bugs.store');

        // M6 — Integrasi Jira
        Route::get('projects/{project}/integrations/jira', [JiraIntegrationController::class, 'show'])->name('projects.integrations.jira.show');
        Route::put('projects/{project}/integrations/jira', [JiraIntegrationController::class, 'update'])->name('projects.integrations.jira.update');
        Route::post('projects/{project}/integrations/jira/test', [JiraIntegrationController::class, 'test'])->name('projects.integrations.jira.test');
        Route::get('projects/{project}/integrations/jira/issues', [JiraIntegrationController::class, 'issues'])->name('projects.integrations.jira.issues');
        Route::get('bugs/{bug}/external-links', [ExternalIssueLinkController::class, 'index'])->name('bugs.external-links.index');
        Route::post('bugs/{bug}/jira', [ExternalIssueLinkController::class, 'store'])->name('bugs.jira.store');
        Route::post('external-links/{link}/retry', [ExternalIssueLinkController::class, 'retry'])->name('external-links.retry');
        Route::delete('external-links/{link}', [ExternalIssueLinkController::class, 'destroy'])->name('external-links.destroy');

        // M9 — Exploratory session
        Route::get('projects/{project}/sessions', [ExploratorySessionController::class, 'index'])->name('projects.sessions.index');
        Route::post('projects/{project}/sessions', [ExploratorySessionController::class, 'store'])->name('projects.sessions.store');
        Route::get('sessions/{session}', [ExploratorySessionController::class, 'show'])->name('sessions.show');
        Route::patch('sessions/{session}', [ExploratorySessionController::class, 'update'])->name('sessions.update');
        Route::delete('sessions/{session}', [ExploratorySessionController::class, 'destroy'])->name('sessions.destroy');
        Route::post('sessions/{session}/start', [ExploratorySessionController::class, 'start'])->name('sessions.start');
        Route::post('sessions/{session}/pause', [ExploratorySessionController::class, 'pause'])->name('sessions.pause');
        Route::post('sessions/{session}/complete', [ExploratorySessionController::class, 'complete'])->name('sessions.complete');
        Route::put('sessions/{session}/testers', [ExploratorySessionController::class, 'testers'])->name('sessions.testers');
        Route::get('sessions/{session}/summary', [ExploratorySessionController::class, 'summary'])->name('sessions.summary');
        Route::get('sessions/{session}/entries', [SessionEntryController::class, 'index'])->name('sessions.entries.index');
        Route::post('sessions/{session}/entries', [SessionEntryController::class, 'store'])->name('sessions.entries.store');
        Route::patch('session-entries/{entry}', [SessionEntryController::class, 'update'])->name('session-entries.update');
        Route::delete('session-entries/{entry}', [SessionEntryController::class, 'destroy'])->name('session-entries.destroy');
        Route::post('session-entries/{entry}/test-case', [SessionEntryController::class, 'storeTestCase'])->name('session-entries.test-case');
        Route::post('session-entries/{entry}/attachments', [AttachmentController::class, 'storeForSessionEntry'])->name('session-entries.attachments.store');
        Route::get('session-entries/{entry}/bugs/draft', [BugController::class, 'draftFromSessionEntry'])->name('session-entries.bugs.draft');
        Route::post('session-entries/{entry}/bugs', [BugController::class, 'storeFromSessionEntry'])->name('session-entries.bugs.store');

        // M10 — Laporan
        Route::get('projects/{project}/reports/execution', [ReportController::class, 'execution'])->name('projects.reports.execution');
        Route::get('projects/{project}/reports/testers', [ReportController::class, 'testers'])->name('projects.reports.testers');
        Route::get('projects/{project}/reports/bugs', [ReportController::class, 'bugs'])->name('projects.reports.bugs');
        Route::get('projects/{project}/reports/dataset', [ReportController::class, 'dataset'])->name('projects.reports.dataset');
        Route::get('runs/{run}/forecast', [ReportController::class, 'forecast'])->name('runs.forecast');
        Route::get('projects/{project}/saved-reports', [SavedReportController::class, 'index'])->name('projects.saved-reports.index');
        Route::post('projects/{project}/saved-reports', [SavedReportController::class, 'store'])->name('projects.saved-reports.store');
        Route::get('saved-reports/{report}', [SavedReportController::class, 'show'])->name('saved-reports.show');
        Route::patch('saved-reports/{report}', [SavedReportController::class, 'update'])->name('saved-reports.update');
        Route::delete('saved-reports/{report}', [SavedReportController::class, 'destroy'])->name('saved-reports.destroy');
        Route::get('saved-reports/{report}/run', [SavedReportController::class, 'run'])->name('saved-reports.run');
        Route::get('saved-reports/{report}/export', [SavedReportController::class, 'export'])->name('saved-reports.export');

        Route::middleware('can:admin')->prefix('admin')->name('admin.')->group(function () {
            Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
            Route::patch('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
            Route::post('users/{user}/reset-password', [AdminUserController::class, 'resetPassword'])->name('users.reset-password');
        });
    });
});
