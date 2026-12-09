<?php

namespace App\Http\Resources;

use App\Models\SavedReport;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SavedReport
 */
class SavedReportResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();

        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'name' => $this->name,
            'description' => $this->description,
            'metric' => $this->metric->value,
            'chart_type' => $this->chart_type->value,
            'filters' => $this->reportFilters()->toArray(),
            'is_shared' => $this->is_shared,
            'owner' => $this->owner ? (new UserResource($this->owner))->resolve($request) : null,
            'can_edit' => $user ? $user->can('update', $this->resource) : false,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
