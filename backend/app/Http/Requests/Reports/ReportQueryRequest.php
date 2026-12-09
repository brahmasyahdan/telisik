<?php

namespace App\Http\Requests\Reports;

use App\Support\Reports\ReportFilters;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Query string halaman laporan: filter + zona waktu pembaca (IANA, mis. Asia/Jakarta).
 */
class ReportQueryRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ReportFilterRules::rules() + [
            'tz' => ['sometimes', 'nullable', 'timezone:all'],
        ];
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if (ReportFilterRules::rangeTooLong($this->all())) {
                $validator->errors()->add('to', __('telisik.reports.range_too_long'));
            }
        }];
    }

    public function filters(): ReportFilters
    {
        return ReportFilters::fromArray($this->validated());
    }

    public function timezone(): string
    {
        return $this->validated('tz') ?: (string) config('app.timezone');
    }
}
