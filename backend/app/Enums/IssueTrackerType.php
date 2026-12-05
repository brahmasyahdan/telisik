<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Jenis issue tracker eksternal. Tambah case baru (mis. github, azure_devops) beserta
 * implementasi `IssueTrackerProvider`-nya tanpa mengubah domain bug.
 */
enum IssueTrackerType: string
{
    use HasValues;

    case Jira = 'jira';
}
