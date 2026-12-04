<?php

namespace App\Http\Requests\TestCases;

use App\Enums\CustomFieldType;
use App\Models\CustomField;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CustomFieldRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (! $this->route('customField') && ! $this->filled('key') && is_string($this->input('label'))) {
            $this->merge(['key' => Str::of($this->input('label'))->ascii()->snake()->replaceMatches('/[^a-z0-9_]/', '')->limit(60, '')->value()]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var CustomField|null $field */
        $field = $this->route('customField');
        $projectId = $field?->project_id ?? $this->route('project')?->id;
        $type = $field?->type ?? CustomFieldType::tryFrom((string) $this->input('type'));

        return [
            // key & type tidak dapat diubah setelah dibuat (nilai tersimpan bergantung padanya)
            'key' => [
                $field ? 'prohibited' : 'required', 'string', 'max:60', 'regex:/^[a-z][a-z0-9_]*$/',
                Rule::unique('custom_fields', 'key')->where('project_id', $projectId),
            ],
            'type' => [$field ? 'prohibited' : 'required', Rule::enum(CustomFieldType::class)],
            'label' => [$field ? 'sometimes' : 'required', 'string', 'max:255'],
            'options' => [
                Rule::requiredIf(! $field && $type?->hasOptions()),
                Rule::prohibitedIf($type !== null && ! $type->hasOptions() && $this->filled('options')),
                'array', 'max:100',
                $type?->hasOptions() ? 'min:1' : 'min:0',
            ],
            'options.*' => ['string', 'max:255', 'distinct'],
            'is_required' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0'],
        ];
    }
}
