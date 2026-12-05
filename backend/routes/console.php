<?php

use App\Jobs\PollIssueTrackers;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('telisik:trackers-poll', function () {
    PollIssueTrackers::dispatchSync();
    $this->info('Status issue tracker sudah disinkronkan.');
})->purpose('Sinkronkan status issue Jira yang tertaut ke bug (polling)');

// Polling status issue Jira (pelengkap webhook)
Schedule::job(new PollIssueTrackers)
    ->cron(sprintf('*/%d * * * *', max(1, min(59, (int) config('telisik.issue_trackers.poll_minutes', 10)))))
    ->withoutOverlapping()
    ->name('poll-issue-trackers');
