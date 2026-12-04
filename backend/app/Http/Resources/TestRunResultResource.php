<?php

namespace App\Http\Resources;

use App\Models\TestRunResult;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TestRunResult
 */
class TestRunResultResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'test_run_case_id' => $this->test_run_case_id,
            'status' => $this->status,
            'executed_by' => new UserResource($this->whenLoaded('executor')),
            'executed_at' => $this->executed_at?->toIso8601String(),
            'duration_seconds' => $this->duration_seconds,
            'note' => $this->note,
        ];
    }
}
