<?php

namespace Database\Factories;

use App\Enums\TestCasePriority;
use App\Enums\TestCaseType;
use App\Models\Folder;
use App\Models\TestCase;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TestCase>
 */
class TestCaseFactory extends Factory
{
    public function definition(): array
    {
        return [
            'folder_id' => Folder::factory(),
            'project_id' => fn (array $attributes) => Folder::find($attributes['folder_id'])->project_id,
            'title' => ucfirst(fake()->sentence(4)),
            'priority' => fake()->randomElement(TestCasePriority::cases()),
            'type' => fake()->randomElement(TestCaseType::cases()),
        ];
    }

    public function inFolder(Folder $folder): static
    {
        return $this->state(fn () => ['folder_id' => $folder->id, 'project_id' => $folder->project_id]);
    }
}
