<?php

namespace App\Http\Resources;

use App\Models\TestRunCase;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TestRunCase
 */
class TestRunCaseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'test_run_id' => $this->test_run_id,
            'test_case_id' => $this->test_case_id,
            'dataset_row_id' => $this->dataset_row_id,
            'parameters' => (object) ($this->parameters ?? []),
            'status' => $this->status,
            'assignee' => new UserResource($this->whenLoaded('assignee')),
            'last_executed_by' => new UserResource($this->whenLoaded('lastExecutor')),
            'last_executed_at' => $this->last_executed_at?->toIso8601String(),
            'test_case' => new TestCaseResource($this->whenLoaded('testCase')),
            'results' => TestRunResultResource::collection($this->whenLoaded('results')),
            'attachments' => AttachmentResource::collection($this->whenLoaded('attachments')),
            'comments_count' => $this->whenCounted('comments'),
            'bugs_count' => $this->whenCounted('bugs'),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
