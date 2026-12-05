<?php

namespace App\Http\Controllers\Api\V1\Projects;

use App\Enums\AutomationStatus;
use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\RunCaseStatus;
use App\Enums\TestCasePriority;
use App\Enums\TestCaseType;
use App\Enums\TestRunStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\TestRunResource;
use App\Models\Project;
use App\Models\TestRunResult;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;

/**
 * @group Project
 */
class DashboardController extends Controller
{
    /**
     * Ringkasan dashboard project: jumlah test case per tipe/prioritas/otomasi, progres run
     * terbaru, dan aktivitas eksekusi 14 hari terakhir.
     *
     * @response {"cases": {"total": 20, "by_type": {"functional": 12}, "by_priority": {"high": 5}, "by_automation_status": {"automated": 3}}, "runs": {"total": 3, "active": 1, "recent": []}, "bugs": {"total": 5, "active": 3, "by_status": {"open": 2}, "active_by_severity": {"critical": 1}}, "activity": [{"date": "2026-12-01", "passed": 4, "failed": 1}], "folders_count": 4, "tags_count": 2}
     */
    public function __invoke(Project $project): JsonResponse
    {
        $this->authorizeProject('view', $project);

        $cases = $project->testCases()->getQuery();
        $byColumn = fn (string $column, array $values) => array_merge(
            array_fill_keys($values, 0),
            (clone $cases)->selectRaw("{$column} as k, count(*) as n")->groupBy($column)->pluck('n', 'k')->map(fn ($n) => (int) $n)->all(),
        );

        $recentRuns = $project->testRuns()->withStatusCounts()->latest('updated_at')->limit(10)->get();
        $activeStatuses = [TestRunStatus::New, TestRunStatus::InProgress, TestRunStatus::UnderReview];

        return response()->json([
            'cases' => [
                'total' => (clone $cases)->count(),
                'by_type' => $byColumn('type', TestCaseType::values()),
                'by_priority' => $byColumn('priority', TestCasePriority::values()),
                'by_automation_status' => $byColumn('automation_status', AutomationStatus::values()),
            ],
            'runs' => [
                'total' => $project->testRuns()->count(),
                'active' => $project->testRuns()->whereIn('status', $activeStatuses)->count(),
                'recent' => $recentRuns->map(fn ($run) => [
                    'id' => $run->id,
                    'name' => $run->name,
                    'status' => $run->status,
                    'updated_at' => $run->updated_at?->toIso8601String(),
                    'progress' => TestRunResource::progress($run),
                ])->all(),
            ],
            'bugs' => $this->bugs($project),
            'activity' => $this->activity($project, 14),
            'folders_count' => $project->folders()->count(),
            'tags_count' => $project->tags()->count(),
        ]);
    }

    /**
     * Ringkasan bug: jumlah per status dan severity bug yang masih aktif.
     *
     * @return array{total: int, active: int, by_status: array<string, int>, active_by_severity: array<string, int>}
     */
    private function bugs(Project $project): array
    {
        $byStatus = array_merge(
            array_fill_keys(BugStatus::values(), 0),
            $project->bugs()->selectRaw('status as k, count(*) as n')->groupBy('status')->pluck('n', 'k')->map(fn ($n) => (int) $n)->all(),
        );
        $activeBySeverity = array_merge(
            array_fill_keys(BugSeverity::values(), 0),
            $project->bugs()->whereIn('status', BugStatus::active())
                ->selectRaw('severity as k, count(*) as n')->groupBy('severity')->pluck('n', 'k')->map(fn ($n) => (int) $n)->all(),
        );
        $active = array_sum(array_map(fn ($s) => $byStatus[$s->value], BugStatus::active()));

        return [
            'total' => array_sum($byStatus),
            'active' => $active,
            'by_status' => $byStatus,
            'active_by_severity' => $activeBySeverity,
        ];
    }

    /**
     * Jumlah hasil eksekusi per hari per status (zona waktu aplikasi).
     *
     * @return list<array<string, int|string>>
     */
    private function activity(Project $project, int $days): array
    {
        $from = Carbon::today()->subDays($days - 1);
        $rows = TestRunResult::query()
            ->join('test_run_cases', 'test_run_cases.id', '=', 'test_run_results.test_run_case_id')
            ->join('test_runs', 'test_runs.id', '=', 'test_run_cases.test_run_id')
            ->where('test_runs.project_id', $project->id)
            ->whereNull('test_runs.deleted_at')
            ->where('test_run_results.executed_at', '>=', $from)
            ->selectRaw('date(test_run_results.executed_at) as day, test_run_results.status, count(*) as n')
            ->groupBy('day', 'test_run_results.status')
            ->get();

        $series = [];
        for ($i = 0; $i < $days; $i++) {
            $date = $from->copy()->addDays($i)->toDateString();
            $series[$date] = ['date' => $date] + array_fill_keys(array_diff(RunCaseStatus::values(), ['untested']), 0);
        }
        foreach ($rows as $row) {
            $day = Carbon::parse($row->getRawOriginal('day'))->toDateString();
            $status = $row->getRawOriginal('status');
            if (isset($series[$day][$status])) {
                $series[$day][$status] = (int) $row->getRawOriginal('n');
            }
        }

        return array_values($series);
    }
}
