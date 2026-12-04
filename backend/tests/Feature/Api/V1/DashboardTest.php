<?php

use App\Enums\RunCaseStatus;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Services\TestRunService;

it('summarizes cases, runs, and recent activity', function () {
    $project = Project::factory()->create();
    $folder = Folder::factory()->create(['project_id' => $project->id]);
    TestCase::factory()->inFolder($folder)->create(['type' => 'functional', 'priority' => 'high']);
    TestCase::factory()->inFolder($folder)->create(['type' => 'functional', 'priority' => 'low']);
    $case = TestCase::factory()->inFolder($folder)->create(['type' => 'security', 'priority' => 'high']);
    $run = TestRun::factory()->create(['project_id' => $project->id]);
    $runCase = TestRunCase::create(['test_run_id' => $run->id, 'test_case_id' => $case->id]);
    app(TestRunService::class)->recordResult($runCase, RunCaseStatus::Passed, null);
    actingAsUser($project->owner);

    $response = $this->getJson("/api/v1/projects/{$project->id}/dashboard")->assertOk()
        ->assertJsonPath('cases.total', 3)
        ->assertJsonPath('cases.by_type.functional', 2)
        ->assertJsonPath('cases.by_type.manual', 0)
        ->assertJsonPath('cases.by_priority.high', 2)
        ->assertJsonPath('runs.total', 1)
        ->assertJsonPath('runs.active', 1)
        ->assertJsonPath('runs.recent.0.progress.counts.passed', 1)
        ->assertJsonCount(14, 'activity');

    expect(collect($response->json('activity'))->last())->toMatchArray(['date' => now()->toDateString(), 'passed' => 1]);
});
