<?php

namespace App\Http\Controllers\Api\V1\TestCases;

use App\Http\Controllers\Controller;
use App\Http\Resources\TestCaseResource;
use App\Models\Folder;
use App\Services\TestCaseCsv;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @group Folder & Test Case
 */
class TestCaseTransferController extends Controller
{
    public function __construct(private readonly TestCaseCsv $csv) {}

    /**
     * Import test case dari CSV ke folder (Developer+). Semua baris divalidasi dulu; bila ada
     * error, tidak ada yang disimpan dan respons 422 berisi daftar baris bermasalah.
     *
     * @bodyParam file file required File CSV (UTF-8, maks 5 MB). Lihat GET /test-cases/csv-template.
     *
     * @response 201 {"imported": 12}
     */
    public function import(Request $request, Folder $folder): JsonResponse
    {
        $this->authorizeProject('design', $folder);
        $request->validate(['file' => ['required', 'file', 'max:5120', 'extensions:csv,txt']]);

        $count = $this->csv->import($folder, $request->file('file')->getRealPath(), $request->user());

        return response()->json(['imported' => $count], Response::HTTP_CREATED);
    }

    /**
     * Export test case folder (beserta subfolder) sebagai CSV atau JSON.
     *
     * @queryParam format string `csv` (default) atau `json`. Example: csv
     */
    public function export(Request $request, Folder $folder): StreamedResponse|JsonResponse
    {
        $this->authorizeProject('view', $folder);
        $request->validate(['format' => ['nullable', 'in:csv,json']]);

        $query = $folder->project->testCases()->getQuery()
            ->whereIn('folder_id', $folder->descendantIdsWithSelf())
            ->with(['steps', 'tags'])
            ->orderBy('folder_id')->orderBy('id');
        $filename = Str::slug($folder->name) ?: 'test-cases';

        if ($request->query('format') === 'json') {
            return TestCaseResource::collection($query->get())->response()
                ->header('Content-Disposition', "attachment; filename=\"{$filename}.json\"");
        }

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            $this->csv->export($query->lazy(200), $out);
            fclose($out);
        }, "{$filename}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * Unduh template CSV import.
     */
    public function template(): Response
    {
        return response($this->csv->template(), Response::HTTP_OK, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="telisik-test-cases-template.csv"',
        ]);
    }
}
