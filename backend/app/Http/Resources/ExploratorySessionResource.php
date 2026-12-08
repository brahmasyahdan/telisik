<?php

namespace App\Http\Resources;

use App\Models\ExploratorySession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Sesi exploratory. `elapsed_seconds` dihitung saat respons dibuat; bila `is_running`, klien
 * menambahkan sendiri waktu sejak respons diterima.
 *
 * @mixin ExploratorySession
 */
class ExploratorySessionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'title' => $this->title,
            'charter' => $this->charter,
            'areas' => $this->areas,
            'timebox_minutes' => $this->timebox_minutes,
            'status' => $this->status,
            'is_running' => $this->isRunning(),
            'elapsed_seconds' => $this->elapsedSecondsAt(now()),
            'started_at' => $this->started_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'created_by' => new UserResource($this->whenLoaded('creator')),
            'testers' => $this->whenLoaded('testers', fn () => $this->testers->map(fn ($tester) => [
                ...(new UserResource($tester))->resolve($request),
                'joined_at' => $tester->pivot->joined_at ? (string) $tester->pivot->joined_at : null,
            ])->values()),
            'tags' => TagResource::collection($this->whenLoaded('tags')),
            'entries_count' => $this->whenCounted('entries'),
            'bugs_count' => $this->whenCounted('bugs'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
