<?php

namespace App\Http\Controllers;

use App\Contracts\BelongsToProject;
use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

abstract class Controller
{
    /**
     * Otorisasi kemampuan project (view/report/design/manage) untuk model milik project.
     */
    protected function authorizeProject(string $ability, BelongsToProject|Project $model): Project
    {
        $project = $model instanceof Project ? $model : $model->owningProject();
        Gate::authorize($ability, $project);

        return $project;
    }

    /**
     * Ukuran halaman dari query `per_page` (dibatasi).
     */
    protected function perPage(Request $request, int $default = 50, int $max = 100): int
    {
        return max(1, min($request->integer('per_page', $default), $max));
    }
}
