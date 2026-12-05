<?php

namespace Database\Factories;

use App\Enums\BugSeverity;
use App\Models\Bug;
use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Bug>
 */
class BugFactory extends Factory
{
    public function definition(): array
    {
        return [
            'project_id' => Project::factory(),
            'title' => fake()->sentence(5),
            'severity' => fake()->randomElement(BugSeverity::values()),
        ];
    }

    public function public(?string $summary = null): static
    {
        return $this->state(fn () => ['is_public' => true, 'public_summary' => $summary]);
    }
}
