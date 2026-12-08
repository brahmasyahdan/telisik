<?php

namespace App\Http\Requests\Sessions;

use App\Models\ExploratorySession;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Buat / ubah sesi exploratory testing.
 */
class SessionRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var ExploratorySession|null $session */
        $session = $this->route('session');
        $required = $session ? 'sometimes' : 'required';

        return [
            'title' => [$required, 'string', 'max:255'],
            'charter' => [$required, 'string', 'max:20000'],
            'areas' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'timebox_minutes' => ['sometimes', 'integer', 'min:1', 'max:1440'],
            'tester_ids' => ['sometimes', 'nullable', 'array', 'max:50'],
            'tester_ids.*' => ['integer', 'distinct'],
            'tag_ids' => ['sometimes', 'nullable', 'array', 'max:50'],
            'tag_ids.*' => ['integer', 'distinct'],
        ];
    }
}
