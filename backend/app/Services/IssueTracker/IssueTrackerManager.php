<?php

namespace App\Services\IssueTracker;

use App\Contracts\IssueTracker\IssueTrackerProvider;
use App\Enums\IssueTrackerType;
use App\Models\IssueTrackerConnection;
use App\Services\IssueTracker\Jira\JiraProvider;

/**
 * Memilih adapter `IssueTrackerProvider` sesuai jenis koneksi.
 */
class IssueTrackerManager
{
    public function for(IssueTrackerConnection $connection): IssueTrackerProvider
    {
        return match ($connection->provider) {
            IssueTrackerType::Jira => new JiraProvider($connection),
        };
    }
}
