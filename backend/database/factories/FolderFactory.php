<?php

namespace Database\Factories;

use App\Models\Folder;
use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Folder>
 */
class FolderFactory extends Factory
{
    public function definition(): array
    {
        return [
            'project_id' => Project::factory(),
            'name' => ucfirst(fake()->words(2, true)),
            'position' => 0,
        ];
    }

    public function childOf(Folder $parent): static
    {
        return $this->state(fn () => ['project_id' => $parent->project_id, 'parent_id' => $parent->id]);
    }
}
