<?php

namespace App\Policies;

use App\Models\SavedReport;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

/**
 * Report privat hanya untuk pembuatnya. Report yang dibagikan bisa dilihat semua yang boleh
 * melihat project, dan diubah/dihapus oleh pembuatnya atau Manager+. Admin lolos lewat Gate::before.
 */
class SavedReportPolicy
{
    public function view(User $user, SavedReport $report): bool
    {
        if ($report->isOwnedBy($user)) {
            return Gate::forUser($user)->allows('view', $report->project);
        }

        return $report->is_shared && Gate::forUser($user)->allows('view', $report->project);
    }

    public function update(User $user, SavedReport $report): bool
    {
        if ($report->isOwnedBy($user)) {
            return Gate::forUser($user)->allows('report', $report->project);
        }

        return $report->is_shared && Gate::forUser($user)->allows('manage', $report->project);
    }

    public function delete(User $user, SavedReport $report): bool
    {
        return $this->update($user, $report);
    }
}
