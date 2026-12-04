<?php

use App\Models\CaseTemplate;
use App\Models\CustomField;
use App\Models\Project;

beforeEach(function () {
    $this->project = Project::factory()->create();
    actingAsUser($this->project->owner);
});

it('creates custom fields with generated keys and immutable type', function () {
    $url = "/api/v1/projects/{$this->project->id}/custom-fields";

    $field = $this->postJson($url, ['label' => 'Target Browser', 'type' => 'select', 'options' => ['Chrome', 'Firefox']])
        ->assertCreated()->assertJsonPath('data.key', 'target_browser')->json('data');
    $this->postJson($url, ['label' => 'Target Browser', 'type' => 'text'])->assertJsonValidationErrors('key');
    $this->postJson($url, ['label' => 'Versi', 'type' => 'select'])->assertJsonValidationErrors('options');

    $this->patchJson("/api/v1/custom-fields/{$field['id']}", ['type' => 'text'])->assertJsonValidationErrors('type');
    $this->patchJson("/api/v1/custom-fields/{$field['id']}", ['label' => 'Browser', 'options' => ['Chrome', 'Edge']])
        ->assertOk()->assertJsonPath('data.options.1', 'Edge');

    $this->getJson($url)->assertOk()->assertJsonCount(1, 'data');
});

it('manages templates with ordered fields and a single default', function () {
    $a = CustomField::forceCreate(['project_id' => $this->project->id, 'key' => 'a', 'label' => 'A', 'type' => 'text']);
    $b = CustomField::forceCreate(['project_id' => $this->project->id, 'key' => 'b', 'label' => 'B', 'type' => 'checkbox']);
    $url = "/api/v1/projects/{$this->project->id}/case-templates";

    $first = $this->postJson($url, ['name' => 'Web', 'is_default' => true, 'field_ids' => [$b->id, $a->id]])
        ->assertCreated()
        ->assertJsonPath('data.fields.0.key', 'b')
        ->assertJsonPath('data.fields.1.position', 2)
        ->json('data');
    $second = $this->postJson($url, ['name' => 'API', 'is_default' => true])->assertCreated()->json('data');

    expect(CaseTemplate::find($first['id'])->is_default)->toBeFalse()
        ->and(CaseTemplate::find($second['id'])->is_default)->toBeTrue();

    $this->patchJson("/api/v1/case-templates/{$first['id']}", ['field_ids' => [$a->id]])
        ->assertOk()->assertJsonCount(1, 'data.fields');

    $foreign = CustomField::forceCreate(['project_id' => Project::factory()->create()->id, 'key' => 'x', 'label' => 'X', 'type' => 'text']);
    $this->patchJson("/api/v1/case-templates/{$first['id']}", ['field_ids' => [$foreign->id]])
        ->assertJsonValidationErrors('field_ids.0');

    $this->getJson($url)->assertOk()->assertJsonPath('data.0.name', 'API');
    $this->deleteJson("/api/v1/case-templates/{$first['id']}")->assertNoContent();
});

it('forbids reporters from managing templates', function () {
    actingAsUser(addMember($this->project, role: 'reporter'));

    $this->getJson("/api/v1/projects/{$this->project->id}/case-templates")->assertOk();
    $this->postJson("/api/v1/projects/{$this->project->id}/case-templates", ['name' => 'X'])->assertForbidden();
});
