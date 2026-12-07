<?php

namespace App\Http\Resources;

use App\Models\Bug;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bug untuk halaman publik: HANYA field aman. Reporter, assignee, email, deskripsi internal,
 * lampiran, komentar, dan tautan Jira tidak pernah dikirim.
 *
 * @mixin Bug
 */
class PublicBugResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'number' => $this->number,
            'title' => $this->title,
            'public_summary' => $this->public_summary,
            'severity' => $this->severity,
            'status' => $this->status,
            'environment' => $this->environment,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
        ];
    }
}
