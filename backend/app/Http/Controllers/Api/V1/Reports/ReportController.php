<?php

namespace App\Http\Controllers\Api\V1\Reports;

use App\Enums\ReportMetric;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\ReportQueryRequest;
use App\Models\Project;
use App\Models\TestRun;
use App\Services\Reports\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * @group Laporan
 *
 * Semua laporan menerima filter yang sama:
 * period (7d|30d|90d|365d|all|custom, bawaan 30d), from & to (Y-m-d, untuk custom),
 * interval (day|week, bawaan otomatis), run_ids[], tag_ids[], dan tz (zona waktu IANA pembaca).
 */
class ReportController extends Controller
{
    public function __construct(private readonly ReportService $reports) {}

    /**
     * Laporan eksekusi: ringkasan, tren per status, tren pass rate, distribusi status, dan progres per run.
     */
    public function execution(ReportQueryRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('view', $project);
        $scope = $this->reports->scope($project, $request->filters(), $request->timezone());

        return response()->json([
            'range' => $scope->toArray(),
            'summary' => $this->reports->executionSummary($scope),
            'trend' => $this->reports->dataset(ReportMetric::ExecutionTrend, $scope),
            'pass_rate' => $this->reports->dataset(ReportMetric::PassRateTrend, $scope),
            'distribution' => $this->reports->dataset(ReportMetric::StatusDistribution, $scope),
            'runs' => $this->reports->dataset(ReportMetric::RunProgress, $scope),
        ]);
    }

    /**
     * Laporan per tester: jumlah eksekusi per status dan durasi rata-rata.
     */
    public function testers(ReportQueryRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('view', $project);
        $scope = $this->reports->scope($project, $request->filters(), $request->timezone());

        return response()->json([
            'range' => $scope->toArray(),
            'summary' => $this->reports->executionSummary($scope),
            'testers' => $this->reports->dataset(ReportMetric::TesterActivity, $scope),
        ]);
    }

    /**
     * Laporan bug: ringkasan, per severity/status/modul, tren dibuat vs resolved, dan waktu sampai resolved.
     */
    public function bugs(ReportQueryRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('view', $project);
        $scope = $this->reports->scope($project, $request->filters(), $request->timezone());

        return response()->json([
            'range' => $scope->toArray(),
            'summary' => $this->reports->bugSummary($scope),
            'by_severity' => $this->reports->dataset(ReportMetric::BugsBySeverity, $scope),
            'by_status' => $this->reports->dataset(ReportMetric::BugsByStatus, $scope),
            'by_folder' => $this->reports->dataset(ReportMetric::BugsByFolder, $scope),
            'trend' => $this->reports->dataset(ReportMetric::BugTrend, $scope),
            'resolution' => $this->reports->dataset(ReportMetric::BugResolutionTime, $scope),
        ]);
    }

    /**
     * Satu metrik dengan filter tertentu (pratinjau di report builder).
     *
     * @queryParam metric string required Salah satu metrik laporan. Example: execution_trend
     */
    public function dataset(ReportQueryRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('view', $project);
        $metric = ReportMetric::from($request->validate(['metric' => ['required', Rule::enum(ReportMetric::class)]])['metric']);
        $scope = $this->reports->scope($project, $request->filters(), $request->timezone());

        return response()->json(['data' => $this->reports->dataset($metric, $scope)]);
    }

    /**
     * Progres run dan perkiraan tanggal selesai berdasarkan laju eksekusi.
     *
     * @queryParam tz string Zona waktu IANA pembaca. Example: Asia/Jakarta
     */
    public function forecast(Request $request, TestRun $run): JsonResponse
    {
        $this->authorizeProject('view', $run);
        $timezone = $request->validate(['tz' => ['sometimes', 'nullable', 'timezone:all']])['tz'] ?? config('app.timezone');

        return response()->json(['data' => $this->reports->forecast($run, (string) $timezone)]);
    }
}
