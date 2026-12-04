<?php

namespace App\Http\Resources;

use App\Models\TestCaseStep;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TestCaseStep
 */
class TestCaseStepResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'position' => $this->position,
            'action' => $this->action,
            'expected' => $this->expected,
        ];
    }
}
