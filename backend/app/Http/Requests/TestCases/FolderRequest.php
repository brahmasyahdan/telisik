<?php

namespace App\Http\Requests\TestCases;

use App\Models\Folder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FolderRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Folder|null $folder */
        $folder = $this->route('folder');
        $projectId = $folder?->project_id ?? $this->route('project')?->id;
        $required = $folder ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'parent_id' => [
                'sometimes', 'nullable', 'integer',
                Rule::exists('folders', 'id')->where('project_id', $projectId)->whereNull('deleted_at'),
            ],
            'position' => ['sometimes', 'integer', 'min:0'],
        ];
    }
}
