<?php

namespace App\Http\Requests\TestCases;

use App\Models\CaseTemplate;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CaseTemplateRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var CaseTemplate|null $template */
        $template = $this->route('caseTemplate');
        $projectId = $template?->project_id ?? $this->route('project')?->id;

        return [
            'name' => [$template ? 'sometimes' : 'required', 'string', 'max:255'],
            'is_default' => ['sometimes', 'boolean'],
            // urutan array = urutan field di form test case
            'field_ids' => ['sometimes', 'array', 'max:100'],
            'field_ids.*' => [
                'integer', 'distinct',
                Rule::exists('custom_fields', 'id')->where('project_id', $projectId),
            ],
        ];
    }
}
