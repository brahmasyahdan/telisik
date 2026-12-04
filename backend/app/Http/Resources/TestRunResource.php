<?php

namespace App\Http\Resources;

use App\Enums\RunCaseStatus;
use App\Models\TestRun;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TestRun
 */
class TestRunResource extends JsonResource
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
            'description' => $this->description,
            'status' => $this->status,
            'source' => $this->source,
            'due_date' => $this->due_date?->toDateString(),
            'started_at' => $this->started_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'progress' => self::progress($this->resource),
            'tags' => TagResource::collection($this->whenLoaded('tags')),
            'created_by' => new UserResource($this->whenLoaded('creator')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Ringkasan progres. Memakai kolom `<status>_count` bila dimuat lewat scope withStatusCounts().
     *
     * @return array{total: int, executed: int, pass_rate: float|null, counts: array<string, int>}
     */
    public static function progress(TestRun $run): array
    {
        $attributes = $run->getAttributes();
        if (array_key_exists('untested_count', $attributes)) {
            $counts = [];
            foreach (RunCaseStatus::values() as $status) {
                $counts[$status] = (int) ($attributes["{$status}_count"] ?? 0);
            }
        } else {
            $counts = $run->statusCounts();
        }

        $total = array_sum($counts);
        $executed = $total - $counts['untested'];

        return [
            'total' => $total,
            'executed' => $executed,
            'pass_rate' => $executed > 0 ? round($counts['passed'] / $executed * 100, 1) : null,
            'counts' => $counts,
        ];
    }
}
