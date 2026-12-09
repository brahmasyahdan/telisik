<?php

use App\Models\Bug;
use App\Models\ExploratorySession;
use App\Models\Project;
use App\Models\SavedReport;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunResult;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoSeeder;
use Illuminate\Support\Facades\Hash;

it('seeds a complete demo project', function () {
    $this->seed(DatabaseSeeder::class);

    $project = Project::sole();
    expect(TestCase::count())->toBe(21)
        ->and(TestCase::where('is_parameterized', true)->count())->toBe(2)
        ->and(TestRun::count())->toBe(2)
        ->and(Bug::count())->toBe(11)
        ->and(Bug::where('is_public', true)->whereNotNull('public_summary')->count())->toBe(5)
        ->and($project->public_bugs_enabled)->toBeTrue()
        ->and($project->members()->count())->toBe(3)
        ->and(Bug::pluck('number')->sort()->values()->all())->toBe(range(1, 11));

    $admin = User::where('email', 'admin@telisik.test')->sole();
    expect($admin->is_admin)->toBeTrue()
        ->and(Hash::check(DemoSeeder::PASSWORD, $admin->password))->toBeTrue();

    // bug dari run case tertaut ke run case asalnya; satu bug tertaut ke dua run
    expect(Bug::whereNotNull('test_run_case_id')->count())->toBe(5)
        ->and(Bug::has('runCases', '>=', 2)->count())->toBe(1);

    // sesi exploratory: selesai (temuan jadi bug & test case), dijeda, direncanakan
    expect(ExploratorySession::pluck('status')->map->value->sort()->values()->all())->toBe(['completed', 'in_progress', 'planned'])
        ->and(Bug::whereNotNull('exploratory_session_entry_id')->count())->toBe(1)
        ->and(ExploratorySession::where('status', 'completed')->sole()->entries()->whereNotNull('converted_test_case_id')->count())->toBe(1);

    // riwayat tersebar ke beberapa minggu terakhir supaya laporan berisi tren; satu report tersimpan
    expect(TestRunResult::min('executed_at'))->toBeLessThan(now()->subDays(20)->toDateTimeString())
        ->and(Bug::whereNotNull('resolved_at')->whereColumn('resolved_at', '>', 'created_at')->count())->toBe(3)
        ->and(SavedReport::where('is_shared', true)->sole()->metric->value)->toBe('execution_trend');

    // data demo terbaca lewat API seperti di aplikasi
    actingAsUser($admin);
    $this->getJson("/api/v1/projects/{$project->id}/dashboard")->assertOk();
    $this->getJson("/api/v1/public/projects/{$project->slug}/bugs")->assertOk()->assertJsonCount(5, 'data');
    $this->getJson("/api/v1/projects/{$project->id}/sessions")->assertOk()->assertJsonCount(3, 'data');
    $this->getJson("/api/v1/projects/{$project->id}/reports/execution?period=30d")->assertOk()
        ->assertJsonPath('summary.executions', 26)
        ->assertJsonCount(2, 'runs.rows');
    $this->getJson("/api/v1/projects/{$project->id}/reports/bugs?period=30d")->assertOk()
        ->assertJsonPath('summary.resolved', 3);
    $report = SavedReport::sole();
    $this->getJson("/api/v1/saved-reports/{$report->id}/run")->assertOk()->assertJsonCount(30, 'data.categories');
});

it('skips demo data in production', function () {
    app()->detectEnvironment(fn () => 'production');

    $this->seed(DatabaseSeeder::class);

    expect(User::count())->toBe(0);
});
