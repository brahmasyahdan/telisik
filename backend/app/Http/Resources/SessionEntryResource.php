<?php

namespace App\Http\Resources;

use App\Models\ExploratorySessionEntry;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Catatan sesi. Catatan yang sudah dihapus (muncul saat polling `?since=`) hanya berisi id dan
 * `is_deleted: true` agar klien bisa membuangnya.
 *
 * @mixin ExploratorySessionEntry
 */
class SessionEntryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        if ($this->trashed()) {
            return [
                'id' => $this->id,
                'session_id' => $this->exploratory_session_id,
                'is_deleted' => true,
                'updated_at' => $this->deleted_at?->format('Y-m-d\TH:i:s.vP'),
            ];
        }

        return [
            'id' => $this->id,
            'session_id' => $this->exploratory_session_id,
            'is_deleted' => false,
            'type' => $this->type,
            'body' => $this->body,
            'offset_seconds' => $this->offset_seconds,
            'author' => new UserResource($this->whenLoaded('author')),
            'converted_test_case' => $this->whenLoaded('convertedTestCase', fn () => $this->convertedTestCase ? [
                'id' => $this->convertedTestCase->id,
                'title' => $this->convertedTestCase->title,
                'folder_id' => $this->convertedTestCase->folder_id,
                'is_deleted' => $this->convertedTestCase->trashed(),
            ] : null),
            'bugs' => $this->whenLoaded('bugs', fn () => $this->bugs->map(fn ($bug) => [
                'id' => $bug->id,
                'number' => $bug->number,
                'title' => $bug->title,
                'status' => $bug->status,
                'severity' => $bug->severity,
            ])->values()),
            'attachments' => AttachmentResource::collection($this->whenLoaded('attachments')),
            'created_at' => $this->created_at?->format('Y-m-d\TH:i:s.vP'),
            'updated_at' => $this->updated_at?->format('Y-m-d\TH:i:s.vP'),
        ];
    }
}
