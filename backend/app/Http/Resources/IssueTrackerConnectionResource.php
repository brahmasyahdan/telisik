<?php

namespace App\Http\Resources;

use App\Models\IssueTrackerConnection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Pengaturan koneksi (hanya untuk Manager). API token tidak pernah dikirim, hanya `has_api_token`.
 *
 * @mixin IssueTrackerConnection
 */
class IssueTrackerConnectionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'provider' => $this->provider,
            'is_enabled' => $this->is_enabled,
            'is_configured' => $this->isConfigured(),
            'base_url' => $this->base_url,
            'email' => $this->email,
            'has_api_token' => filled($this->api_token),
            'project_key' => $this->project_key,
            'issue_type' => $this->issue_type,
            'severity_priority_map' => (object) ($this->severity_priority_map ?? []),
            'status_map' => array_values($this->status_map ?? []),
            'webhook_url' => $this->exists ? route('v1.webhooks.jira', $this->resource) : null,
            'webhook_secret' => $this->exists ? $this->webhook_secret : null,
            'last_polled_at' => $this->last_polled_at?->toIso8601String(),
            'last_error' => $this->last_error,
            'last_error_at' => $this->last_error_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
