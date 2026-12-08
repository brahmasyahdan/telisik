<?php

namespace Database\Factories;

use App\Models\ExploratorySession;
use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ExploratorySession>
 */
class ExploratorySessionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'project_id' => Project::factory(),
            'title' => 'Sesi '.fake()->words(2, true),
            'charter' => 'Jelajahi '.fake()->words(3, true),
            'timebox_minutes' => 60,
        ];
    }
}
