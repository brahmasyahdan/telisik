<?php

namespace App\Http\Resources;

use App\Models\Bug;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bug untuk pengguna internal (anggota project). Halaman publik memakai resource terpisah.
 *
 * @mixin Bug
 */
class BugResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'number' => $this->number,
            'title' => $this->title,
            'description' => $this->description,
            'steps_to_reproduce' => $this->steps_to_reproduce,
            'expected_result' => $this->expected_result,
            'actual_result' => $this->actual_result,
            'severity' => $this->severity,
            'priority' => $this->priority,
            'status' => $this->status,
            'environment' => $this->environment,
            'is_public' => $this->is_public,
            'public_summary' => $this->public_summary,
            'reporter' => new UserResource($this->whenLoaded('reporter')),
            'assignee' => new UserResource($this->whenLoaded('assignee')),
            'folder_id' => $this->folder_id,
            'folder' => $this->whenLoaded('folder', fn () => $this->folder ? ['id' => $this->folder->id, 'name' => $this->folder->name] : null),
            'test_case_id' => $this->test_case_id,
            'test_case' => $this->whenLoaded('testCase', fn () => $this->testCase ? [
                'id' => $this->testCase->id,
                'title' => $this->testCase->title,
                'folder_id' => $this->testCase->folder_id,
                'is_deleted' => $this->testCase->trashed(),
            ] : null),
            'test_run_case_id' => $this->test_run_case_id,
            'run_case' => $this->whenLoaded('runCase', fn () => $this->runCase ? [
                'id' => $this->runCase->id,
                'status' => $this->runCase->status,
                'run' => [
                    'id' => $this->runCase->run->id,
                    'name' => $this->runCase->run->name,
                    'is_deleted' => $this->runCase->run->trashed(),
                ],
            ] : null),
            'linked_run_cases' => $this->whenLoaded('runCases', fn () => $this->runCases->map(fn ($runCase) => [
                'id' => $runCase->id,
                'status' => $runCase->status,
                'is_origin' => $runCase->id === $this->test_run_case_id,
                'run' => [
                    'id' => $runCase->run->id,
                    'name' => $runCase->run->name,
                    'is_deleted' => $runCase->run->trashed(),
                ],
            ])->values()),
            'exploratory_session_entry_id' => $this->exploratory_session_entry_id,
            'session_entry' => $this->whenLoaded('sessionEntry', fn () => $this->sessionEntry ? [
                'id' => $this->sessionEntry->id,
                'type' => $this->sessionEntry->type,
                'offset_seconds' => $this->sessionEntry->offset_seconds,
                'is_deleted' => $this->sessionEntry->trashed(),
                'session' => [
                    'id' => $this->sessionEntry->session->id,
                    'title' => $this->sessionEntry->session->title,
                    'is_deleted' => $this->sessionEntry->session->trashed(),
                ],
            ] : null),
            'attachments' => AttachmentResource::collection($this->whenLoaded('attachments')),
            'attachments_count' => $this->whenCounted('attachments'),
            'comments_count' => $this->whenCounted('comments'),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
