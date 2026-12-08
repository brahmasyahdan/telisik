<?php

namespace App\Http\Requests\Bugs;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\TestCasePriority;
use App\Models\Bug;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Buat / ubah bug. Dipakai juga untuk POST /run-cases/{runCase}/bugs dan
 * POST /session-entries/{entry}/bugs, di mana semua field opsional (diisi otomatis).
 */
class BugRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Bug|null $bug */
        $bug = $this->route('bug');
        // dari run case / catatan sesi: semua field opsional (diisi otomatis)
        $fromRunCase = $this->route('runCase') !== null || $this->route('entry') !== null;
        $titleRule = $bug || $fromRunCase ? 'sometimes' : 'required';

        return [
            'title' => [$titleRule, 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'steps_to_reproduce' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'expected_result' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'actual_result' => ['sometimes', 'nullable', 'string', 'max:100000'],
            'severity' => ['sometimes', Rule::enum(BugSeverity::class)],
            'priority' => ['sometimes', Rule::enum(TestCasePriority::class)],
            'status' => ['sometimes', Rule::enum(BugStatus::class)],
            'environment' => ['sometimes', 'nullable', 'string', 'max:255'],
            'assignee_id' => ['sometimes', 'nullable', 'integer'],
            'folder_id' => ['sometimes', 'nullable', 'integer'],
            'test_case_id' => ['sometimes', 'nullable', 'integer'],
            'is_public' => ['sometimes', 'boolean'],
            'public_summary' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'copy_attachments' => [$fromRunCase ? 'sometimes' : 'prohibited', 'boolean'],
        ];
    }
}
