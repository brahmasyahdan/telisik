<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\ReportChartType;
use App\Enums\ReportMetric;
use App\Models\Concerns\Auditable;
use App\Support\Reports\ReportFilters;
use Database\Factories\SavedReportFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Report tersimpan: metrik + tipe chart + filter. Privat milik pembuatnya, atau dibagikan ke
 * semua anggota project (is_shared).
 */
#[Fillable(['name', 'description', 'metric', 'chart_type', 'filters', 'is_shared'])]
class SavedReport extends Model implements BelongsToProject
{
    /** @use HasFactory<SavedReportFactory> */
    use Auditable, HasFactory, SoftDeletes;

    protected $attributes = [
        'description' => null,
        'filters' => '{}',
        'is_shared' => false,
    ];

    protected function casts(): array
    {
        return [
            'metric' => ReportMetric::class,
            'chart_type' => ReportChartType::class,
            'filters' => 'array',
            'is_shared' => 'boolean',
        ];
    }

    public function owningProject(): Project
    {
        return $this->project;
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id')->withTrashed();
    }

    public function reportFilters(): ReportFilters
    {
        return ReportFilters::fromArray($this->filters ?? []);
    }

    public function isOwnedBy(User $user): bool
    {
        return $this->owner_id === $user->id;
    }
}
