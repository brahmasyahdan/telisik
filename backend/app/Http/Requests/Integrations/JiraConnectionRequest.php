<?php

namespace App\Http\Requests\Integrations;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Pengaturan koneksi Jira Cloud (simpan & test connection). API token kosong = pakai yang tersimpan.
 */
class JiraConnectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $merge = [];
        foreach (['base_url', 'email', 'project_key', 'issue_type', 'api_token'] as $field) {
            if (is_string($this->input($field))) {
                $merge[$field] = trim($this->input($field)) === '' ? null : trim($this->input($field));
            }
        }
        if (isset($merge['base_url'])) {
            $merge['base_url'] = rtrim($merge['base_url'], '/');
        }
        if (isset($merge['project_key'])) {
            $merge['project_key'] = Str::upper($merge['project_key']);
        }
        $this->merge($merge);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'is_enabled' => ['sometimes', 'boolean'],
            'base_url' => ['sometimes', 'nullable', 'string', 'max:255', 'url:https', $this->allowedHost(...)],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'api_token' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'project_key' => ['sometimes', 'nullable', 'string', 'max:50', 'regex:/^[A-Z][A-Z0-9_]*$/'],
            'issue_type' => ['sometimes', 'nullable', 'string', 'max:100'],
            'severity_priority_map' => ['sometimes', 'array:'.implode(',', BugSeverity::values())],
            'severity_priority_map.*' => ['nullable', 'string', 'max:100'],
            'status_map' => ['sometimes', 'array', 'max:50'],
            'status_map.*.external' => ['required', 'string', 'max:100', 'distinct:ignore_case'],
            'status_map.*.status' => ['required', Rule::enum(BugStatus::class)],
            'regenerate_webhook_secret' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Batasi host base URL (default *.atlassian.net) agar server tidak dipakai mengakses host internal.
     */
    private function allowedHost(string $attribute, mixed $value, Closure $fail): void
    {
        $host = Str::lower((string) parse_url((string) $value, PHP_URL_HOST));
        $allowed = config('telisik.issue_trackers.allowed_hosts', []);

        foreach ($allowed as $pattern) {
            if ($pattern === '*' || Str::is(Str::lower($pattern), $host)) {
                return;
            }
        }

        $fail(__('telisik.tracker.host_not_allowed', ['host' => $host ?: '-', 'allowed' => implode(', ', $allowed)]));
    }
}
