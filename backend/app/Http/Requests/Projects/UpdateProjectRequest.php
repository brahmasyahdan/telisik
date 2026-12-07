<?php

namespace App\Http\Requests\Projects;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProjectRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'is_public' => ['sometimes', 'boolean'],
            'public_bugs_enabled' => ['sometimes', 'boolean'],
            'public_bugs_noindex' => ['sometimes', 'boolean'],
            'settings' => ['sometimes', 'array:auto_create_bugs_on_fail'],
            'settings.auto_create_bugs_on_fail' => ['sometimes', 'boolean'],
        ];
    }
}
