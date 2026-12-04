<?php

namespace App\Http\Resources;

use App\Enums\ProjectRole;
use App\Models\ProjectMember;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ProjectMember
 */
class ProjectMemberResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $project = $this->relationLoaded('project') ? $this->project : null;
        // Email anggota hanya terlihat oleh Manager project (dan admin).
        $showEmail = $viewer && $project && ($viewer->isAdmin() || $project->userHasRole($viewer, ProjectRole::Manager));

        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'user_id' => $this->user_id,
            'role' => $this->role->value,
            'is_owner' => $project ? $project->owner_id === $this->user_id : null,
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->when($showEmail, $this->user->email),
                'avatar_url' => $this->user->avatarUrl(),
            ]),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
