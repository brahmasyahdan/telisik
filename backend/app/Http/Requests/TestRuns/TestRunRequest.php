<?php

namespace App\Http\Requests\TestRuns;

use App\Enums\TestRunStatus;
use App\Models\TestRun;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TestRunRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var TestRun|null $run */
        $run = $this->route('run');

        return [
            'name' => [$run ? 'sometimes' : 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'status' => ['sometimes', Rule::enum(TestRunStatus::class)],
            'due_date' => ['sometimes', 'nullable', 'date'],
            'tag_ids' => ['sometimes', 'nullable', 'array', 'max:50'],
            'tag_ids.*' => ['integer', 'distinct'],
            // hanya saat membuat; untuk mengubah isi run pakai PUT /runs/{run}/cases
            'case_ids' => [$run ? 'prohibited' : 'sometimes', 'array', 'max:5000'],
            'case_ids.*' => ['integer', 'distinct'],
        ];
    }
}
