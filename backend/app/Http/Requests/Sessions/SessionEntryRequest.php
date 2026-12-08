<?php

namespace App\Http\Requests\Sessions;

use App\Enums\SessionEntryType;
use App\Models\ExploratorySessionEntry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Tulis / ubah catatan sesi (teks biasa).
 */
class SessionEntryRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var ExploratorySessionEntry|null $entry */
        $entry = $this->route('entry');

        return [
            'type' => ['sometimes', Rule::enum(SessionEntryType::class)],
            'body' => [$entry ? 'sometimes' : 'required', 'string', 'max:20000', 'not_regex:/^\s*$/'],
        ];
    }
}
