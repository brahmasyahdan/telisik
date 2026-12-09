<?php

namespace App\Providers;

use App\Models\Attachment;
use App\Models\Bug;
use App\Models\CaseTemplate;
use App\Models\Comment;
use App\Models\CustomField;
use App\Models\ExploratorySession;
use App\Models\ExploratorySessionEntry;
use App\Models\ExternalIssueLink;
use App\Models\Folder;
use App\Models\IssueTrackerConnection;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\SavedReport;
use App\Models\Tag;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Foundation\DevCommands;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Model::shouldBeStrict(! $this->app->isProduction());

        Gate::define('admin', fn (User $user) => $user->isAdmin());

        // Admin global boleh melakukan semua aksi project.
        Gate::before(fn (User $user, string $ability) => $user->isAdmin() && $ability !== 'admin' ? true : null);

        Relation::enforceMorphMap([
            'user' => User::class,
            'project' => Project::class,
            'project_member' => ProjectMember::class,
            'tag' => Tag::class,
            'folder' => Folder::class,
            'test_case' => TestCase::class,
            'custom_field' => CustomField::class,
            'case_template' => CaseTemplate::class,
            'attachment' => Attachment::class,
            'comment' => Comment::class,
            'test_run' => TestRun::class,
            'test_run_case' => TestRunCase::class,
            'bug' => Bug::class,
            'issue_tracker_connection' => IssueTrackerConnection::class,
            'external_issue_link' => ExternalIssueLink::class,
            'exploratory_session' => ExploratorySession::class,
            'exploratory_session_entry' => ExploratorySessionEntry::class,
            'saved_report' => SavedReport::class,
        ]);

        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(config('telisik.api_rate_limit'))->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('auth', function (Request $request) {
            return [
                Limit::perMinute(10)->by($request->ip()),
                Limit::perMinute(5)->by(mb_strtolower((string) $request->input('email')).'|'.$request->ip()),
            ];
        });

        RateLimiter::for('public', function (Request $request) {
            return Limit::perMinute(60)->by($request->ip());
        });

        RateLimiter::for('webhooks', function (Request $request) {
            return Limit::perMinute(300)->by($request->ip());
        });

        $this->registerDevCommands();
        $this->configureDevServerUploads();
    }

    /**
     * Proses yang dijalankan oleh `composer run dev` / `php artisan dev`.
     */
    /**
     * `php artisan serve` memakai php.ini CLI, yang di Ubuntu membatasi unggahan 2 MB per file, sehingga
     * lampiran seperti video rekaman layar gagal saat pengembangan. Tambahkan `php/uploads.ini` lewat
     * PHP_INI_SCAN_DIR (diwarisi server `php -S`). Pemisah di depan mempertahankan direktori scan
     * bawaan, tempat ekstensi seperti pdo_pgsql dimuat.
     */
    private function configureDevServerUploads(): void
    {
        if (! $this->app->runningInConsole() || $this->app->isProduction()) {
            return;
        }

        $directory = base_path('php');
        $current = (string) getenv('PHP_INI_SCAN_DIR');
        if (! in_array($directory, explode(PATH_SEPARATOR, $current), true)) {
            $value = $current.PATH_SEPARATOR.$directory;
            putenv("PHP_INI_SCAN_DIR={$value}");
            $_ENV['PHP_INI_SCAN_DIR'] = $_SERVER['PHP_INI_SCAN_DIR'] = $value;
        }

        // Mode serve dengan reload hanya meneruskan variabel yang terdaftar.
        if (! in_array('PHP_INI_SCAN_DIR', ServeCommand::$passthroughVariables, true)) {
            ServeCommand::$passthroughVariables[] = 'PHP_INI_SCAN_DIR';
        }
    }

    private function registerDevCommands(): void
    {
        if (! $this->app->runningInConsole() || ! class_exists(DevCommands::class)) {
            return;
        }

        // Server dev multi-worker (PHP_CLI_SERVER_WORKERS) agar request paralel tidak antre;
        // opsi ini hanya berlaku dengan --no-reload.
        DevCommands::artisan('serve --no-reload', 'server');
        DevCommands::artisan('schedule:work', 'scheduler');

        if (is_dir(base_path('../frontend'))) {
            DevCommands::register('npm --prefix ../frontend run dev', 'frontend');
        }
    }
}
