<?php

namespace App\Http\Requests\TestCases;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkTestCaseRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $projectId = $this->route('project')?->id;

        return [
            'action' => ['required', Rule::in(['delete', 'duplicate', 'move'])],
            'ids' => ['required', 'array', 'min:1', 'max:1000'],
            'ids.*' => ['integer', 'distinct'],
            'folder_id' => [
                Rule::requiredIf($this->input('action') === 'move'), 'nullable', 'integer',
                Rule::exists('folders', 'id')->where('project_id', $projectId)->whereNull('deleted_at'),
            ],
        ];
    }
}
