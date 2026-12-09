<?php

namespace App\Http\Requests\Reports;

use App\Enums\ReportChartType;
use App\Enums\ReportMetric;
use App\Models\SavedReport;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Buat / ubah report tersimpan.
 */
class SavedReportRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var SavedReport|null $report */
        $report = $this->route('report');
        $required = $report ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'metric' => [$required, Rule::enum(ReportMetric::class)],
            'chart_type' => ['sometimes', 'nullable', Rule::enum(ReportChartType::class)],
            'is_shared' => ['sometimes', 'boolean'],
            'filters' => ['sometimes', 'nullable', 'array'],
        ] + ReportFilterRules::rules('filters.');
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            /** @var SavedReport|null $report */
            $report = $this->route('report');
            $metric = ReportMetric::tryFrom((string) $this->input('metric', $report?->metric->value));
            $chart = ReportChartType::tryFrom((string) $this->input('chart_type'));
            if ($metric && $chart && ! in_array($chart, $metric->chartTypes(), true)) {
                $validator->errors()->add('chart_type', __('telisik.reports.chart_not_supported'));
            }
            if (ReportFilterRules::rangeTooLong((array) $this->input('filters', []))) {
                $validator->errors()->add('filters.to', __('telisik.reports.range_too_long'));
            }
        }];
    }
}
