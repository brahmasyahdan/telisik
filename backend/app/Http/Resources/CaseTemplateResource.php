<?php

namespace App\Http\Resources;

use App\Models\CaseTemplate;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CaseTemplate
 */
class CaseTemplateResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'name' => $this->name,
            'is_default' => $this->is_default,
            'fields' => CustomFieldResource::collection($this->whenLoaded('fields')),
            'cases_count' => $this->whenCounted('testCases'),
        ];
    }
}
