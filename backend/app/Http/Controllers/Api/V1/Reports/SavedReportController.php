<?php

namespace App\Http\Controllers\Api\V1\Reports;

use App\Enums\ReportChartType;
use App\Enums\ReportMetric;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\SavedReportRequest;
use App\Http\Resources\SavedReportResource;
use App\Models\Project;
use App\Models\SavedReport;
use App\Services\Reports\ReportExporter;
use App\Services\Reports\ReportService;
use App\Support\Reports\ReportFilters;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @group Laporan
 */
class SavedReportController extends Controller
{
    public function __construct(private readonly ReportService $reports) {}

    /**
     * Report tersimpan milik saya dan yang dibagikan di project ini.
     */
    public function index(Request $request, Project $project): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $project);
        $user = $request->user();

        $reports = $project->savedReports()
            ->with('owner')
            ->where(fn ($q) => $q->where('owner_id', $user->id)->orWhere('is_shared', true))
            ->orderBy('name')
            ->orderBy('id')
            ->get();

        return SavedReportResource::collection($reports);
    }

    /**
     * Simpan report baru (Reporter+).
     */
    public function store(SavedReportRequest $request, Project $project): JsonResponse
    {
        $this->authorizeProject('report', $project);
        $data = $request->validated();
        $metric = ReportMetric::from($data['metric']);

        $report = new SavedReport([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'metric' => $metric,
            'chart_type' => $data['chart_type'] ?? $metric->defaultChartType(),
            'filters' => ReportFilters::fromArray($data['filters'] ?? [])->toArray(),
            'is_shared' => $data['is_shared'] ?? false,
        ]);
        $report->project_id = $project->id;
        $report->owner_id = $request->user()->id;
        $report->save();

        return (new SavedReportResource($report->load('owner')))->response()->setStatusCode(201);
    }

    public function show(SavedReport $report): SavedReportResource
    {
        Gate::authorize('view', $report);

        return new SavedReportResource($report->load('owner'));
    }

    /**
     * Ubah report (pembuat, atau Manager+ untuk report yang dibagikan).
     */
    public function update(SavedReportRequest $request, SavedReport $report): SavedReportResource
    {
        Gate::authorize('update', $report);
        $data = $request->validated();

        $report->fill(array_intersect_key($data, array_flip(['name', 'description', 'is_shared'])));
        if (isset($data['metric'])) {
            $report->metric = ReportMetric::from($data['metric']);
        }
        if (! empty($data['chart_type'])) {
            $report->chart_type = ReportChartType::from($data['chart_type']);
        } elseif (! in_array($report->chart_type, $report->metric->chartTypes(), true)) {
            $report->chart_type = $report->metric->defaultChartType();
        }
        if (array_key_exists('filters', $data)) {
            $report->filters = ReportFilters::fromArray($data['filters'] ?? [])->toArray();
        }
        $report->save();

        return new SavedReportResource($report->load('owner'));
    }

    public function destroy(SavedReport $report): Response
    {
        Gate::authorize('delete', $report);
        $report->delete();

        return response()->noContent();
    }

    /**
     * Jalankan report: dataset dengan filter tersimpan (periode relatif dihitung dari hari ini).
     *
     * @queryParam tz string Zona waktu IANA pembaca. Example: Asia/Jakarta
     */
    public function run(Request $request, SavedReport $report): JsonResponse
    {
        Gate::authorize('view', $report);
        $scope = $this->reports->scope($report->project, $report->reportFilters(), $this->timezone($request));

        return response()->json([
            'report' => (new SavedReportResource($report->load('owner')))->resolve($request),
            'data' => $this->reports->dataset($report->metric, $scope),
        ]);
    }

    /**
     * Export report ke CSV atau PDF.
     *
     * @queryParam format string `csv` (bawaan) atau `pdf`. Example: pdf
     * @queryParam tz string Zona waktu IANA pembaca. Example: Asia/Jakarta
     * @queryParam locale string Bahasa file (`id`/`en`); bawaan bahasa respons API. Example: en
     */
    public function export(Request $request, SavedReport $report, ReportExporter $exporter): Response|StreamedResponse
    {
        Gate::authorize('view', $report);
        $input = $request->validate([
            'format' => ['nullable', 'in:csv,pdf'],
            'locale' => ['nullable', Rule::in(config('telisik.locales'))],
        ]);
        $format = $input['format'] ?? 'csv';
        // File mengikuti bahasa yang sedang dilihat pengguna di UI.
        if (! empty($input['locale'])) {
            app()->setLocale($input['locale']);
        }
        $scope = $this->reports->scope($report->project, $report->reportFilters(), $this->timezone($request));
        $dataset = $this->reports->dataset($report->metric, $scope);
        $filename = (Str::slug($report->name) ?: 'report').'-'.$scope->to->format('Ymd').'.'.$format;

        if ($format === 'pdf') {
            return response($exporter->pdf($report, $dataset, $request->user()), 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ]);
        }

        return response()->streamDownload(function () use ($exporter, $dataset) {
            $out = fopen('php://output', 'w');
            $exporter->csv($dataset, $out);
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function timezone(Request $request): string
    {
        return (string) ($request->validate(['tz' => ['sometimes', 'nullable', 'timezone:all']])['tz'] ?? config('app.timezone'));
    }
}
