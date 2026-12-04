<?php

namespace App\Http\Requests\TestCases;

use App\Enums\AutomationStatus;
use App\Enums\ContentMode;
use App\Enums\TestCasePriority;
use App\Enums\TestCaseType;
use App\Models\TestCase;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi buat (POST, field wajib) & ubah (PATCH, semua opsional) test case.
 */
class TestCaseRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var TestCase|null $case */
        $case = $this->route('testCase');
        $projectId = $case?->project_id ?? $this->route('folder')?->project_id;
        $required = $case ? 'sometimes' : 'required';

        return [
            'title' => [$required, 'string', 'max:255'],
            'external_id' => [
                'sometimes', 'nullable', 'string', 'max:100',
                Rule::unique('test_cases', 'external_id')
                    ->where('project_id', $projectId)
                    ->whereNull('deleted_at')
                    ->ignore($case?->id),
            ],
            'description' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'preconditions' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'expected_result' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'content_mode' => ['sometimes', Rule::enum(ContentMode::class)],
            'type' => ['sometimes', Rule::enum(TestCaseType::class)],
            'priority' => ['sometimes', Rule::enum(TestCasePriority::class)],
            'automation_status' => ['sometimes', Rule::enum(AutomationStatus::class)],
            'case_template_id' => [
                'sometimes', 'nullable', 'integer',
                Rule::exists('case_templates', 'id')->where('project_id', $projectId),
            ],
            'custom_values' => ['sometimes', 'nullable', 'array'],
            'folder_id' => [
                Rule::prohibitedIf(! $case), 'sometimes', 'integer',
                Rule::exists('folders', 'id')->where('project_id', $projectId)->whereNull('deleted_at'),
            ],
            'steps' => ['sometimes', 'nullable', 'array', 'max:300'],
            'steps.*.action' => ['required', 'string', 'max:20000'],
            'steps.*.expected' => ['nullable', 'string', 'max:20000'],
            'tag_ids' => ['sometimes', 'nullable', 'array', 'max:50'],
            'tag_ids.*' => ['integer', 'distinct'],
        ];
    }
}
