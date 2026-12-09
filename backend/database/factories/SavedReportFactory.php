<?php

namespace Database\Factories;

use App\Enums\ReportChartType;
use App\Enums\ReportMetric;
use App\Models\Project;
use App\Models\SavedReport;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SavedReport>
 */
class SavedReportFactory extends Factory
{
    public function definition(): array
    {
        return [
            'project_id' => Project::factory(),
            'owner_id' => User::factory(),
            'name' => fake()->sentence(3),
            'metric' => ReportMetric::ExecutionTrend,
            'chart_type' => ReportChartType::Bar,
            'filters' => ['period' => '30d'],
            'is_shared' => false,
        ];
    }

    public function shared(): static
    {
        return $this->state(['is_shared' => true]);
    }
}
