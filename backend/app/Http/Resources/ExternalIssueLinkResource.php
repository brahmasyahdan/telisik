<?php

namespace App\Http\Resources;

use App\Models\ExternalIssueLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ExternalIssueLink
 */
class ExternalIssueLinkResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'provider' => $this->whenLoaded('tracker', fn () => $this->tracker->provider),
            'mode' => $this->mode,
            'external_key' => $this->external_key,
            'external_url' => $this->external_url,
            'external_status' => $this->external_status,
            'sync_state' => $this->sync_state,
            'include_attachments' => $this->include_attachments,
            'uploaded_attachments_count' => count($this->metaValue('uploaded_attachment_ids', [])),
            'last_error' => $this->last_error,
            'attempts' => $this->attempts,
            'creator' => new UserResource($this->whenLoaded('creator')),
            'last_synced_at' => $this->last_synced_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
