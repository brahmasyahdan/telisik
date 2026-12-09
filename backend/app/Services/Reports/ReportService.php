<?php

namespace App\Services\Reports;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\ReportMetric;
use App\Enums\RunCaseStatus;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestRun;
use App\Support\Reports\ReportFilters;
use App\Support\Reports\ReportScope;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Metrik laporan eksekusi, tester, dan bug.
 *
 * Setiap metrik menghasilkan "dataset" dengan bentuk yang sama, dipakai untuk chart, tabel,
 * report tersimpan, dan export:
 *   categories + series (untuk chart), columns + rows (untuk tabel/CSV/PDF), range.
 *
 * Definisi:
 * - Eksekusi = satu hasil yang dicatat (test_run_results); eksekusi ulang dihitung lagi.
 * - Pass rate = passed / semua eksekusi × 100 (sama dengan progres run).
 * - Filter tag mencocokkan tag test case; untuk bug, lewat test case asal bug.
 * - Filter run untuk bug mencocokkan bug yang tertaut ke run case di run tersebut.
 */
class ReportService
{
    /** Status hasil eksekusi (untested bukan hasil eksekusi). */
    public const EXECUTED_STATUSES = ['passed', 'failed', 'blocked', 'retest', 'skipped'];

    public const MAX_RUNS = 20;

    public const MAX_FOLDERS = 15;

    public function scope(Project $project, ReportFilters $filters, string $timezone, ?CarbonImmutable $now = null): ReportScope
    {
        [$from, $to] = $filters->range($timezone, $this->earliest($project), $now);

        return new ReportScope($project, $filters, $timezone, $from, $to);
    }

    /**
     * @return array<string, mixed>
     */
    public function dataset(ReportMetric $metric, ReportScope $scope): array
    {
        $data = match ($metric) {
            ReportMetric::ExecutionTrend => $this->executionTrend($scope),
            ReportMetric::PassRateTrend => $this->passRateTrend($scope),
            ReportMetric::StatusDistribution => $this->statusDistribution($scope),
            ReportMetric::RunProgress => $this->runProgress($scope),
            ReportMetric::TesterActivity => $this->testerActivity($scope),
            ReportMetric::BugsBySeverity => $this->bugsBySeverity($scope),
            ReportMetric::BugsByStatus => $this->bugsByStatus($scope),
            ReportMetric::BugsByFolder => $this->bugsByFolder($scope),
            ReportMetric::BugTrend => $this->bugTrend($scope),
            ReportMetric::BugResolutionTime => $this->bugResolutionTime($scope),
        };

        return ['metric' => $metric->value, 'range' => $scope->toArray()] + $data;
    }

    // ---------------------------------------------------------------- ringkasan

    /**
     * Angka utama eksekusi dalam rentang.
     *
     * @return array<string, int|float|null>
     */
    public function executionSummary(ReportScope $scope): array
    {
        $row = $this->results($scope)
            ->selectRaw('count(*) as executions')
            ->selectRaw("count(*) filter (where r.status = 'passed') as passed")
            ->selectRaw("count(*) filter (where r.status = 'failed') as failed")
            ->selectRaw('avg(r.duration_seconds) as avg_duration')
            ->selectRaw('count(distinct r.executed_by) as testers')
            ->selectRaw('count(distinct r.test_run_case_id) as run_cases')
            ->selectRaw('count(distinct tr.id) as runs')
            ->first();

        $executions = (int) $row->executions;

        return [
            'executions' => $executions,
            'passed' => (int) $row->passed,
            'failed' => (int) $row->failed,
            'pass_rate' => $this->percent((int) $row->passed, $executions),
            'avg_duration_seconds' => $row->avg_duration !== null ? (int) round((float) $row->avg_duration) : null,
            'testers' => (int) $row->testers,
            'run_cases' => (int) $row->run_cases,
            'runs' => (int) $row->runs,
        ];
    }

    /**
     * Angka utama bug: dibuat & resolved dalam rentang, aktif saat ini, rata-rata waktu sampai resolved.
     *
     * @return array<string, int|float|null>
     */
    public function bugSummary(ReportScope $scope): array
    {
        $active = array_map(fn (BugStatus $s) => $s->value, BugStatus::active());
        $resolved = $this->bugs($scope)
            ->whereBetween('b.resolved_at', [$scope->fromUtc, $scope->toUtc])
            ->selectRaw('count(*) as n, avg(extract(epoch from (b.resolved_at - b.created_at))) as avg_seconds')
            ->first();
        $current = $this->bugs($scope)->whereIn('b.status', $active)
            ->selectRaw('count(*) as n')
            ->selectRaw("count(*) filter (where b.severity = 'critical') as critical")
            ->first();

        return [
            'created' => $this->bugs($scope)->whereBetween('b.created_at', [$scope->fromUtc, $scope->toUtc])->count(),
            'resolved' => (int) $resolved->n,
            'active' => (int) $current->n,
            'active_critical' => (int) $current->critical,
            'avg_resolution_hours' => $resolved->avg_seconds !== null ? round((float) $resolved->avg_seconds / 3600, 1) : null,
        ];
    }

    // ---------------------------------------------------------------- forecast run

    /**
     * Progres run dan perkiraan tanggal selesai berdasarkan laju eksekusi sejak hasil pertama.
     *
     * @return array<string, mixed>
     */
    public function forecast(TestRun $run, string $timezone, ?CarbonImmutable $now = null): array
    {
        $counts = $run->statusCounts();
        $total = array_sum($counts);
        $executed = $total - $counts['untested'];
        $remaining = $total - $executed;
        $today = ($now ?? CarbonImmutable::now())->setTimezone($timezone)->startOfDay();

        $span = DB::table('test_run_results as r')
            ->join('test_run_cases as rc', 'rc.id', '=', 'r.test_run_case_id')
            ->where('rc.test_run_id', $run->id)
            ->selectRaw('min(r.executed_at) as first_at, max(r.executed_at) as last_at')
            ->first();
        $local = fn (?string $value) => $value
            ? CarbonImmutable::parse($value, (string) config('app.timezone'))->setTimezone($timezone)->startOfDay()
            : null;
        $firstDay = $local($span->first_at);
        $lastDay = $local($span->last_at);
        $dueDate = $run->due_date ? CarbonImmutable::parse($run->due_date->toDateString(), $timezone) : null;

        $velocity = null;
        $estimate = null;
        if ($total === 0) {
            $state = 'empty';
        } elseif ($executed === 0 || ! $firstDay) {
            $state = 'not_started';
        } elseif ($remaining === 0) {
            $state = 'completed';
            $estimate = $lastDay;
        } else {
            $days = max(1, (int) $firstDay->diffInDays($today) + 1);
            $velocity = $executed / $days;
            $estimate = $today->addDays((int) ceil($remaining / $velocity));
            $state = match (true) {
                ! $dueDate => 'no_due_date',
                $dueDate->lessThan($today) => 'overdue',
                $estimate->greaterThan($dueDate) => 'at_risk',
                default => 'on_track',
            };
        }

        return [
            'total' => $total,
            'executed' => $executed,
            'remaining' => $remaining,
            'progress' => $this->percent($executed, $total),
            'pass_rate' => $this->percent($counts['passed'], $executed),
            'counts' => $counts,
            'velocity_per_day' => $velocity !== null ? round($velocity, 1) : null,
            'started_on' => $firstDay?->toDateString(),
            'last_executed_on' => $lastDay?->toDateString(),
            'due_date' => $dueDate?->toDateString(),
            'estimated_completion_date' => $estimate?->toDateString(),
            'state' => $state,
        ];
    }

    // ---------------------------------------------------------------- metrik eksekusi

    /**
     * @return array<string, mixed>
     */
    private function executionTrend(ReportScope $scope): array
    {
        $grid = $this->executionGrid($scope);
        $rows = [];
        foreach ($grid as $bucket => $counts) {
            $total = array_sum($counts);
            $rows[] = ['period' => $bucket] + $counts + ['total' => $total, 'pass_rate' => $this->percent($counts['passed'], $total)];
        }

        return [
            'category_type' => 'date',
            'categories' => array_keys($grid),
            'series' => array_map(fn ($status) => [
                'key' => $status,
                'data' => array_values(array_map(fn ($counts) => $counts[$status], $grid)),
            ], self::EXECUTED_STATUSES),
            'series_type' => 'case_status',
            'columns' => array_merge(
                [['key' => 'period', 'type' => 'date']],
                array_map(fn ($s) => ['key' => $s, 'type' => 'number'], self::EXECUTED_STATUSES),
                [['key' => 'total', 'type' => 'number'], ['key' => 'pass_rate', 'type' => 'percent']],
            ),
            'rows' => $rows,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function passRateTrend(ReportScope $scope): array
    {
        $rows = [];
        foreach ($this->executionGrid($scope) as $bucket => $counts) {
            $total = array_sum($counts);
            $rows[] = ['period' => $bucket, 'total' => $total, 'passed' => $counts['passed'], 'pass_rate' => $this->percent($counts['passed'], $total)];
        }

        return [
            'category_type' => 'date',
            'categories' => array_column($rows, 'period'),
            'series' => [['key' => 'pass_rate', 'data' => array_column($rows, 'pass_rate')]],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'period', 'type' => 'date'],
                ['key' => 'total', 'type' => 'number'],
                ['key' => 'passed', 'type' => 'number'],
                ['key' => 'pass_rate', 'type' => 'percent'],
            ],
            'rows' => $rows,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function statusDistribution(ReportScope $scope): array
    {
        $counts = array_fill_keys(self::EXECUTED_STATUSES, 0);
        foreach ($this->results($scope)->selectRaw('r.status, count(*) as n')->groupBy('r.status')->get() as $row) {
            $counts[$row->status] = (int) $row->n;
        }
        $total = array_sum($counts);

        return [
            'category_type' => 'case_status',
            'categories' => self::EXECUTED_STATUSES,
            'series' => [['key' => 'executions', 'data' => array_values($counts)]],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'status', 'type' => 'case_status'],
                ['key' => 'executions', 'type' => 'number'],
                ['key' => 'share', 'type' => 'percent'],
            ],
            'rows' => array_map(fn ($status) => [
                'status' => $status,
                'executions' => $counts[$status],
                'share' => $this->percent($counts[$status], $total),
            ], self::EXECUTED_STATUSES),
        ];
    }

    /**
     * Progres per run (status run case saat ini) beserta perkiraan selesai.
     *
     * @return array<string, mixed>
     */
    private function runProgress(ReportScope $scope): array
    {
        $runs = TestRun::query()
            ->where('project_id', $scope->project->id)
            ->when($scope->filters->runIds,
                fn ($q, $ids) => $q->whereIn('id', $ids),
                fn ($q) => $q->where(fn ($q) => $q
                    ->whereBetween('created_at', [$scope->fromUtc, $scope->toUtc])
                    ->orWhereExists(fn (Builder $sub) => $sub->selectRaw('1')
                        ->from('test_run_cases as rc')
                        ->join('test_run_results as r', 'r.test_run_case_id', '=', 'rc.id')
                        ->whereColumn('rc.test_run_id', 'test_runs.id')
                        ->whereBetween('r.executed_at', [$scope->fromUtc, $scope->toUtc])))
            )
            ->latest('updated_at')
            ->orderByDesc('id')
            ->limit(self::MAX_RUNS)
            ->get();

        $statuses = RunCaseStatus::values();
        $counts = [];
        if ($runs->isNotEmpty()) {
            $query = DB::table('test_run_cases as rc')
                ->whereIn('rc.test_run_id', $runs->modelKeys())
                ->selectRaw('rc.test_run_id, rc.status, count(*) as n')
                ->groupBy('rc.test_run_id', 'rc.status');
            $this->whereCaseTagged($query, $scope, 'rc.test_case_id');
            foreach ($query->get() as $row) {
                $counts[$row->test_run_id][$row->status] = (int) $row->n;
            }
        }

        $rows = [];
        foreach ($runs as $run) {
            $runCounts = array_merge(array_fill_keys($statuses, 0), $counts[$run->id] ?? []);
            $total = array_sum($runCounts);
            $executed = $total - $runCounts['untested'];
            $forecast = $this->forecast($run, $scope->timezone);
            $rows[] = ['run' => $run->name, 'run_id' => $run->id, 'run_status' => $run->status->value]
                + $runCounts
                + [
                    'total' => $total,
                    'progress' => $this->percent($executed, $total),
                    'pass_rate' => $this->percent($runCounts['passed'], $executed),
                    'due_date' => $forecast['due_date'],
                    'estimated_completion' => $forecast['estimated_completion_date'],
                    'forecast_state' => $forecast['state'],
                ];
        }

        $seriesStatuses = [...self::EXECUTED_STATUSES, 'untested'];

        return [
            'category_type' => 'text',
            'categories' => array_column($rows, 'run'),
            'series' => array_map(fn ($status) => ['key' => $status, 'data' => array_column($rows, $status)], $seriesStatuses),
            'series_type' => 'case_status',
            'columns' => array_merge(
                [['key' => 'run', 'type' => 'text'], ['key' => 'run_status', 'type' => 'run_status']],
                array_map(fn ($s) => ['key' => $s, 'type' => 'number'], $seriesStatuses),
                [
                    ['key' => 'total', 'type' => 'number'],
                    ['key' => 'progress', 'type' => 'percent'],
                    ['key' => 'pass_rate', 'type' => 'percent'],
                    ['key' => 'due_date', 'type' => 'date'],
                    ['key' => 'estimated_completion', 'type' => 'date'],
                    ['key' => 'forecast_state', 'type' => 'forecast_state'],
                ],
            ),
            'rows' => $rows,
        ];
    }

    /**
     * Eksekusi per tester: jumlah per status dan durasi.
     *
     * @return array<string, mixed>
     */
    private function testerActivity(ReportScope $scope): array
    {
        $raw = $this->results($scope)
            ->leftJoin('users as u', 'u.id', '=', 'r.executed_by')
            ->selectRaw('r.executed_by, u.name, r.status, count(*) as n, sum(r.duration_seconds) as duration_sum, count(r.duration_seconds) as duration_count')
            ->groupBy('r.executed_by', 'u.name', 'r.status')
            ->get();

        $testers = [];
        foreach ($raw as $row) {
            $key = $row->executed_by ?? 0;
            $testers[$key] ??= [
                'tester' => $row->name ?? __('telisik.reports.unknown_user'),
                'user_id' => $row->executed_by,
                'counts' => array_fill_keys(self::EXECUTED_STATUSES, 0),
                'duration_sum' => 0,
                'duration_count' => 0,
            ];
            $testers[$key]['counts'][$row->status] = (int) $row->n;
            $testers[$key]['duration_sum'] += (int) $row->duration_sum;
            $testers[$key]['duration_count'] += (int) $row->duration_count;
        }

        $rows = array_map(function (array $tester) {
            $executions = array_sum($tester['counts']);

            return ['tester' => $tester['tester'], 'user_id' => $tester['user_id']]
                + $tester['counts']
                + [
                    'executions' => $executions,
                    'pass_rate' => $this->percent($tester['counts']['passed'], $executions),
                    'avg_duration' => $tester['duration_count'] > 0 ? (int) round($tester['duration_sum'] / $tester['duration_count']) : null,
                    'total_duration' => $tester['duration_sum'],
                ];
        }, array_values($testers));
        usort($rows, fn ($a, $b) => [$b['executions'], $a['tester']] <=> [$a['executions'], $b['tester']]);

        return [
            'category_type' => 'text',
            'categories' => array_column($rows, 'tester'),
            'series' => array_map(fn ($status) => ['key' => $status, 'data' => array_column($rows, $status)], self::EXECUTED_STATUSES),
            'series_type' => 'case_status',
            'columns' => array_merge(
                [['key' => 'tester', 'type' => 'text'], ['key' => 'executions', 'type' => 'number']],
                array_map(fn ($s) => ['key' => $s, 'type' => 'number'], self::EXECUTED_STATUSES),
                [
                    ['key' => 'pass_rate', 'type' => 'percent'],
                    ['key' => 'avg_duration', 'type' => 'duration'],
                    ['key' => 'total_duration', 'type' => 'duration'],
                ],
            ),
            'rows' => $rows,
        ];
    }

    // ---------------------------------------------------------------- metrik bug

    /**
     * Bug yang dibuat dalam rentang, per severity.
     *
     * @return array<string, mixed>
     */
    private function bugsBySeverity(ReportScope $scope): array
    {
        $severities = BugSeverity::values();
        $active = $this->activeSql();
        $data = $this->bugs($scope)
            ->whereBetween('b.created_at', [$scope->fromUtc, $scope->toUtc])
            ->selectRaw("b.severity, count(*) as total, count(*) filter (where {$active}) as active")
            ->groupBy('b.severity')
            ->get()
            ->keyBy('severity');

        $rows = array_map(fn ($severity) => [
            'severity' => $severity,
            'bugs' => (int) ($data[$severity]->total ?? 0),
            'active' => (int) ($data[$severity]->active ?? 0),
            'resolved' => (int) ($data[$severity]->total ?? 0) - (int) ($data[$severity]->active ?? 0),
        ], $severities);

        return [
            'category_type' => 'severity',
            'categories' => $severities,
            'series' => [['key' => 'bugs', 'data' => array_column($rows, 'bugs')]],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'severity', 'type' => 'severity'],
                ['key' => 'bugs', 'type' => 'number'],
                ['key' => 'active', 'type' => 'number'],
                ['key' => 'resolved', 'type' => 'number'],
            ],
            'rows' => $rows,
        ];
    }

    /**
     * Bug yang dibuat dalam rentang, per status saat ini.
     *
     * @return array<string, mixed>
     */
    private function bugsByStatus(ReportScope $scope): array
    {
        $statuses = BugStatus::values();
        $counts = array_merge(
            array_fill_keys($statuses, 0),
            $this->bugs($scope)
                ->whereBetween('b.created_at', [$scope->fromUtc, $scope->toUtc])
                ->selectRaw('b.status, count(*) as n')
                ->groupBy('b.status')
                ->pluck('n', 'status')
                ->map(fn ($n) => (int) $n)
                ->all(),
        );
        $total = array_sum($counts);

        return [
            'category_type' => 'bug_status',
            'categories' => $statuses,
            'series' => [['key' => 'bugs', 'data' => array_values($counts)]],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'status', 'type' => 'bug_status'],
                ['key' => 'bugs', 'type' => 'number'],
                ['key' => 'share', 'type' => 'percent'],
            ],
            'rows' => array_map(fn ($status) => [
                'status' => $status,
                'bugs' => $counts[$status],
                'share' => $this->percent($counts[$status], $total),
            ], $statuses),
        ];
    }

    /**
     * Bug yang dibuat dalam rentang, per modul (folder); modul terbanyak dulu, sisanya digabung.
     *
     * @return array<string, mixed>
     */
    private function bugsByFolder(ReportScope $scope): array
    {
        $active = $this->activeSql();
        $data = $this->bugs($scope)
            ->whereBetween('b.created_at', [$scope->fromUtc, $scope->toUtc])
            ->selectRaw("b.folder_id, count(*) as total, count(*) filter (where {$active}) as active")
            ->groupBy('b.folder_id')
            ->get()
            ->sortBy([['total', 'desc'], ['folder_id', 'asc']])
            ->values();

        $paths = $this->folderPaths($scope->project);
        $rows = [];
        $other = ['bugs' => 0, 'active' => 0];
        foreach ($data as $index => $row) {
            if ($index >= self::MAX_FOLDERS) {
                $other['bugs'] += (int) $row->total;
                $other['active'] += (int) $row->active;

                continue;
            }
            $rows[] = [
                'folder' => $row->folder_id ? ($paths[$row->folder_id] ?? __('telisik.reports.deleted_folder')) : __('telisik.reports.no_folder'),
                'folder_id' => $row->folder_id,
                'bugs' => (int) $row->total,
                'active' => (int) $row->active,
                'resolved' => (int) $row->total - (int) $row->active,
            ];
        }
        if ($other['bugs'] > 0) {
            $rows[] = ['folder' => __('telisik.reports.other'), 'folder_id' => null, 'bugs' => $other['bugs'], 'active' => $other['active'], 'resolved' => $other['bugs'] - $other['active']];
        }

        return [
            'category_type' => 'text',
            'categories' => array_column($rows, 'folder'),
            'series' => [
                ['key' => 'active', 'data' => array_column($rows, 'active')],
                ['key' => 'resolved', 'data' => array_column($rows, 'resolved')],
            ],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'folder', 'type' => 'text'],
                ['key' => 'bugs', 'type' => 'number'],
                ['key' => 'active', 'type' => 'number'],
                ['key' => 'resolved', 'type' => 'number'],
            ],
            'rows' => $rows,
        ];
    }

    /**
     * Bug dibuat vs resolved per hari/minggu.
     *
     * @return array<string, mixed>
     */
    private function bugTrend(ReportScope $scope): array
    {
        $grid = array_fill_keys($scope->buckets(), ['created' => 0, 'resolved' => 0]);
        foreach (['created' => 'b.created_at', 'resolved' => 'b.resolved_at'] as $key => $column) {
            [$bucketSql, $bindings] = $scope->bucketSql($column);
            $rows = $this->bugs($scope)
                ->whereBetween($column, [$scope->fromUtc, $scope->toUtc])
                ->selectRaw("{$bucketSql} as bucket, count(*) as n", $bindings)
                ->groupBy('bucket')
                ->get();
            foreach ($rows as $row) {
                $bucket = CarbonImmutable::parse($row->bucket)->toDateString();
                if (isset($grid[$bucket])) {
                    $grid[$bucket][$key] = (int) $row->n;
                }
            }
        }

        return [
            'category_type' => 'date',
            'categories' => array_keys($grid),
            'series' => [
                ['key' => 'created', 'data' => array_column($grid, 'created')],
                ['key' => 'resolved', 'data' => array_column($grid, 'resolved')],
            ],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'period', 'type' => 'date'],
                ['key' => 'created', 'type' => 'number'],
                ['key' => 'resolved', 'type' => 'number'],
            ],
            'rows' => array_map(fn ($bucket) => ['period' => $bucket] + $grid[$bucket], array_keys($grid)),
        ];
    }

    /**
     * Rata-rata waktu dari bug dibuat sampai resolved, untuk bug yang resolved dalam rentang.
     *
     * @return array<string, mixed>
     */
    private function bugResolutionTime(ReportScope $scope): array
    {
        $severities = BugSeverity::values();
        $data = $this->bugs($scope)
            ->whereBetween('b.resolved_at', [$scope->fromUtc, $scope->toUtc])
            ->selectRaw('b.severity, count(*) as n, avg(extract(epoch from (b.resolved_at - b.created_at))) as avg_seconds')
            ->groupBy('b.severity')
            ->get()
            ->keyBy('severity');

        $rows = array_map(fn ($severity) => [
            'severity' => $severity,
            'resolved' => (int) ($data[$severity]->n ?? 0),
            'avg_hours' => isset($data[$severity]) ? round((float) $data[$severity]->avg_seconds / 3600, 1) : null,
        ], $severities);

        return [
            'category_type' => 'severity',
            'categories' => $severities,
            'series' => [['key' => 'avg_hours', 'data' => array_column($rows, 'avg_hours')]],
            'series_type' => 'measure',
            'columns' => [
                ['key' => 'severity', 'type' => 'severity'],
                ['key' => 'resolved', 'type' => 'number'],
                ['key' => 'avg_hours', 'type' => 'hours'],
            ],
            'rows' => $rows,
        ];
    }

    // ---------------------------------------------------------------- query dasar

    /**
     * Hasil eksekusi dalam rentang (run yang belum dihapus), dengan filter run dan tag.
     */
    private function results(ReportScope $scope): Builder
    {
        $query = DB::table('test_run_results as r')
            ->join('test_run_cases as rc', 'rc.id', '=', 'r.test_run_case_id')
            ->join('test_runs as tr', 'tr.id', '=', 'rc.test_run_id')
            ->where('tr.project_id', $scope->project->id)
            ->whereNull('tr.deleted_at')
            ->whereIn('r.status', self::EXECUTED_STATUSES)
            ->whereBetween('r.executed_at', [$scope->fromUtc, $scope->toUtc])
            ->when($scope->filters->runIds, fn ($q, $ids) => $q->whereIn('tr.id', $ids));
        $this->whereCaseTagged($query, $scope, 'rc.test_case_id');

        return $query;
    }

    /**
     * Jumlah eksekusi per bucket waktu per status.
     *
     * @return array<string, array<string, int>>
     */
    private function executionGrid(ReportScope $scope): array
    {
        $grid = array_fill_keys($scope->buckets(), array_fill_keys(self::EXECUTED_STATUSES, 0));
        [$bucketSql, $bindings] = $scope->bucketSql('r.executed_at');
        $rows = $this->results($scope)
            ->selectRaw("{$bucketSql} as bucket, r.status, count(*) as n", $bindings)
            ->groupBy('bucket', 'r.status')
            ->get();
        foreach ($rows as $row) {
            $bucket = CarbonImmutable::parse($row->bucket)->toDateString();
            if (isset($grid[$bucket])) {
                $grid[$bucket][$row->status] = (int) $row->n;
            }
        }

        return $grid;
    }

    /**
     * Bug project (belum dihapus) dengan filter run dan tag.
     */
    private function bugs(ReportScope $scope): Builder
    {
        $query = DB::table('bugs as b')
            ->where('b.project_id', $scope->project->id)
            ->whereNull('b.deleted_at');

        if ($runIds = $scope->filters->runIds) {
            $query->where(fn (Builder $q) => $q
                ->whereIn('b.test_run_case_id', fn (Builder $sub) => $sub->select('id')->from('test_run_cases')->whereIn('test_run_id', $runIds))
                ->orWhereExists(fn (Builder $sub) => $sub->selectRaw('1')
                    ->from('bug_run_case as brc')
                    ->join('test_run_cases as lrc', 'lrc.id', '=', 'brc.test_run_case_id')
                    ->whereColumn('brc.bug_id', 'b.id')
                    ->whereIn('lrc.test_run_id', $runIds)));
        }
        $this->whereCaseTagged($query, $scope, 'b.test_case_id');

        return $query;
    }

    private function whereCaseTagged(Builder $query, ReportScope $scope, string $caseColumn): void
    {
        if (! $tagIds = $scope->filters->tagIds) {
            return;
        }
        $query->whereExists(fn (Builder $sub) => $sub->selectRaw('1')
            ->from('taggables as tg')
            ->where('tg.taggable_type', 'test_case')
            ->whereColumn('tg.taggable_id', $caseColumn)
            ->whereIn('tg.tag_id', $tagIds));
    }

    private function activeSql(): string
    {
        $values = implode(',', array_map(fn (BugStatus $s) => "'{$s->value}'", BugStatus::active()));

        return "b.status in ({$values})";
    }

    /**
     * Path folder "Induk / Anak" untuk semua folder project (termasuk yang terhapus).
     *
     * @return array<int, string>
     */
    private function folderPaths(Project $project): array
    {
        $folders = Folder::withTrashed()->where('project_id', $project->id)->get(['id', 'name', 'parent_id'])->keyBy('id');
        $paths = [];
        foreach ($folders as $folder) {
            $names = [];
            $cursor = $folder;
            $guard = 0;
            while ($cursor && $guard++ < 50) {
                array_unshift($names, $cursor->name);
                $cursor = $cursor->parent_id ? $folders->get($cursor->parent_id) : null;
            }
            $paths[$folder->id] = implode(' / ', $names);
        }

        return $paths;
    }

    /**
     * Awal data project untuk periode "semua": waktu terawal antara project dibuat,
     * eksekusi pertama, dan bug pertama.
     */
    private function earliest(Project $project): CarbonImmutable
    {
        $candidates = array_filter([
            $project->created_at?->toImmutable(),
            ($first = DB::table('test_run_results as r')
                ->join('test_run_cases as rc', 'rc.id', '=', 'r.test_run_case_id')
                ->join('test_runs as tr', 'tr.id', '=', 'rc.test_run_id')
                ->where('tr.project_id', $project->id)
                ->min('r.executed_at')) ? CarbonImmutable::parse($first, (string) config('app.timezone')) : null,
            ($bug = DB::table('bugs')->where('project_id', $project->id)->min('created_at'))
                ? CarbonImmutable::parse($bug, (string) config('app.timezone')) : null,
        ]);

        return $candidates ? min($candidates) : CarbonImmutable::now();
    }

    private function percent(int $part, int $whole): ?float
    {
        return $whole > 0 ? round($part / $whole * 100, 1) : null;
    }
}
