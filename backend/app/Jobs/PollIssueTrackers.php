<?php

namespace App\Jobs;

use App\Models\IssueTrackerConnection;
use App\Services\IssueTracker\IssueTrackerService;
use App\Support\IssueTracker\IssueTrackerException;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Polling terjadwal status issue tertaut (pelengkap webhook bila webhook tidak dipasang/terlewat).
 */
class PollIssueTrackers implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 600;

    public int $uniqueFor = 900;

    public function handle(IssueTrackerService $service): void
    {
        IssueTrackerConnection::query()
            ->where('is_enabled', true)
            ->whereHas('links', fn ($q) => $q->whereNotNull('external_key'))
            ->with('project')
            ->each(function (IssueTrackerConnection $connection) use ($service) {
                if (! $connection->isUsable()) {
                    return;
                }
                try {
                    $service->poll($connection);
                } catch (IssueTrackerException) {
                    // sudah dicatat di last_error koneksi
                }
            });
    }
}
