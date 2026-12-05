<?php

namespace App\Jobs;

use App\Models\ExternalIssueLink;
use App\Services\IssueTracker\IssueTrackerService;
use App\Support\IssueTracker\IssueTrackerException;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

/**
 * Kirim bug ke tracker (buat issue / komentar + lampiran). Gangguan sementara (jaringan, 429, 5xx)
 * dicoba ulang dengan backoff; kesalahan konfigurasi/data langsung ditandai gagal agar tampil di UI.
 */
class SyncExternalIssueLink implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    public int $uniqueFor = 3600;

    public function __construct(public ExternalIssueLink $link) {}

    public function uniqueId(): string
    {
        return (string) $this->link->id;
    }

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [30, 120, 600, 1800];
    }

    public function handle(IssueTrackerService $service): void
    {
        $link = $this->link->fresh(['linkable', 'tracker']);
        if ($link === null) {
            return;
        }
        $link->forceFill(['attempts' => $link->attempts + 1])->save();

        try {
            $service->sync($link);
        } catch (IssueTrackerException $e) {
            $this->handleFailure($service, $link, $e->getMessage(), $e->retryable);
        } catch (Throwable $e) {
            report($e);
            $this->handleFailure($service, $link, $e->getMessage(), true);
        }
    }

    public function failed(?Throwable $exception): void
    {
        $link = $this->link->fresh();
        if ($link !== null) {
            app(IssueTrackerService::class)->markFailed($link, $exception?->getMessage() ?: 'Job failed');
        }
    }

    private function handleFailure(IssueTrackerService $service, ExternalIssueLink $link, string $message, bool $retryable): void
    {
        $canRetry = $retryable && $this->job !== null
            && $this->job->getConnectionName() !== 'sync'
            && $this->attempts() < $this->tries;

        if (! $canRetry) {
            $service->markFailed($link, $message);

            return;
        }

        // tetap pending, error terakhir terlihat di UI sampai percobaan berikutnya
        $link->forceFill(['last_error' => $message])->save();
        $this->release($this->backoff()[$this->attempts() - 1] ?? 1800);
    }
}
