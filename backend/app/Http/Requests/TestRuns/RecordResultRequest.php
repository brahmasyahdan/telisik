<?php

namespace App\Http\Requests\TestRuns;

use App\Enums\RunCaseStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RecordResultRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $bulk = $this->route('run') !== null;

        return [
            'status' => ['required', Rule::enum(RunCaseStatus::class)],
            'duration_seconds' => [$bulk ? 'prohibited' : 'nullable', 'integer', 'min:0', 'max:2592000'],
            'note' => ['nullable', 'string', 'max:20000'],
            'run_case_ids' => [$bulk ? 'required' : 'prohibited', 'array', 'min:1', 'max:1000'],
            'run_case_ids.*' => ['integer', 'distinct'],
        ];
    }
}
