<?php

namespace App\Http\Requests\Projects;

use App\Enums\ProjectRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMemberRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $project = $this->route('project');

        return [
            'user_id' => [
                'required', 'integer',
                Rule::exists('users', 'id')->whereNull('deleted_at'),
                Rule::unique('project_members', 'user_id')->where('project_id', $project?->id),
            ],
            'role' => ['required', Rule::enum(ProjectRole::class)],
        ];
    }
}
