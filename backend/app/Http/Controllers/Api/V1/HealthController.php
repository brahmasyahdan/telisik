<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * @group Sistem
 */
class HealthController extends Controller
{
    /**
     * Status kesehatan aplikasi (database, queue, storage).
     *
     * @unauthenticated
     */
    public function __invoke(): JsonResponse
    {
        $checks = [
            'database' => $this->check(fn () => DB::select('select 1')),
            'storage' => $this->check(function () {
                $disk = Storage::disk(config('telisik.attachments.disk'));
                $disk->put('.health', 'ok');
                $disk->delete('.health');
            }),
            'queue' => $this->check(function () {
                if (config('queue.default') === 'database') {
                    DB::table('jobs')->limit(1)->count();
                }
            }),
        ];

        $healthy = collect($checks)->every(fn ($c) => $c['ok']);

        return response()->json([
            'data' => [
                'status' => $healthy ? 'ok' : 'degraded',
                'app' => config('app.name'),
                'checks' => $checks,
            ],
        ], $healthy ? 200 : 503);
    }

    /**
     * Endpoint ini publik: hanya kirim status ok/gagal, tanpa detail internal.
     *
     * @return array{ok: bool}
     */
    private function check(callable $probe): array
    {
        try {
            $probe();

            return ['ok' => true];
        } catch (Throwable $e) {
            report($e);

            return ['ok' => false];
        }
    }
}
