<?php

namespace App\Http\Requests\Projects;

use App\Models\Tag;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class TagRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $tag = $this->route('tag');
        $projectId = $tag?->project_id ?? $this->route('project')?->id;

        return [
            'name' => [
                'required', 'string', 'max:50',
                function (string $attribute, mixed $value, Closure $fail) use ($projectId, $tag) {
                    $exists = Tag::where('project_id', $projectId)
                        ->named((string) $value)
                        ->when($tag, fn ($q) => $q->whereKeyNot($tag->id))
                        ->exists();
                    if ($exists) {
                        $fail(__('validation.unique', ['attribute' => $attribute]));
                    }
                },
            ],
        ];
    }
}
