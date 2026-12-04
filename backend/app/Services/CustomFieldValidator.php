<?php

namespace App\Services;

use App\Enums\CustomFieldType;
use App\Models\CaseTemplate;
use App\Models\CustomField;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Validasi & normalisasi nilai custom field test case (disimpan sebagai JSONB, key = field.key).
 */
class CustomFieldValidator
{
    /**
     * @param  array<string, mixed>  $values
     * @return array<string, mixed> nilai yang sudah dinormalisasi (field di luar template dibuang)
     */
    public function validate(?CaseTemplate $template, array $values): array
    {
        if (! $template) {
            return [];
        }

        /** @var Collection<int, CustomField> $fields */
        $fields = $template->relationLoaded('fields') ? $template->fields : $template->fields()->get();
        $errors = [];
        $clean = [];

        foreach ($fields as $field) {
            $value = $values[$field->key] ?? null;
            $attribute = "custom_values.{$field->key}";

            if ($this->isEmpty($value)) {
                if ($field->is_required) {
                    $errors[$attribute][] = __('validation.required', ['attribute' => $field->label]);
                }

                continue;
            }

            $result = $this->normalize($field, $value);

            if ($result === null) {
                $errors[$attribute][] = __('validation.in', ['attribute' => $field->label]);
            } else {
                $clean[$field->key] = $result[0];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $clean;
    }

    /**
     * @return array{0: mixed}|null null bila tidak valid
     */
    private function normalize(CustomField $field, mixed $value): ?array
    {
        $options = $field->options ?? [];

        return match ($field->type) {
            CustomFieldType::Text => is_scalar($value) && mb_strlen((string) $value) <= 5000 ? [(string) $value] : null,
            CustomFieldType::Number => is_numeric($value) ? [$value + 0] : null,
            CustomFieldType::Checkbox => filter_var($value, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE) === null
                ? null : [filter_var($value, FILTER_VALIDATE_BOOL)],
            CustomFieldType::Date => is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) && strtotime($value) !== false
                ? [$value] : null,
            CustomFieldType::Select => is_string($value) && in_array($value, $options, true) ? [$value] : null,
            CustomFieldType::MultiSelect => is_array($value) && array_diff($value, $options) === []
                ? [array_values(array_unique($value))] : null,
        };
    }

    private function isEmpty(mixed $value): bool
    {
        return $value === null || $value === '' || $value === [];
    }
}
