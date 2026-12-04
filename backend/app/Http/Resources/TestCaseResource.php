<?php

namespace App\Http\Resources;

use App\Models\TestCase;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TestCase
 */
class TestCaseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'folder_id' => $this->folder_id,
            'case_template_id' => $this->case_template_id,
            'external_id' => $this->external_id,
            'title' => $this->title,
            'description' => $this->description,
            'preconditions' => $this->preconditions,
            'expected_result' => $this->expected_result,
            'content_mode' => $this->content_mode,
            'type' => $this->type,
            'priority' => $this->priority,
            'automation_status' => $this->automation_status,
            'custom_values' => (object) ($this->custom_values ?? []),
            'is_parameterized' => $this->is_parameterized,
            'steps' => TestCaseStepResource::collection($this->whenLoaded('steps')),
            'steps_count' => $this->whenCounted('steps'),
            'tags' => TagResource::collection($this->whenLoaded('tags')),
            'attachments' => AttachmentResource::collection($this->whenLoaded('attachments')),
            'folder' => new FolderResource($this->whenLoaded('folder')),
            'created_by' => new UserResource($this->whenLoaded('creator')),
            'updated_by' => new UserResource($this->whenLoaded('updater')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            // terisi bila test case sudah dihapus tetapi masih muncul di riwayat test run
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
