<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\AutomationStatus;
use App\Enums\ContentMode;
use App\Enums\TestCasePriority;
use App\Enums\TestCaseType;
use App\Models\Concerns\Auditable;
use Database\Factories\TestCaseFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'folder_id', 'case_template_id', 'external_id', 'title', 'description', 'preconditions',
    'expected_result', 'content_mode', 'type', 'priority', 'automation_status', 'custom_values',
])]
#[Hidden(['search_vector'])]
class TestCase extends Model implements BelongsToProject
{
    /** @use HasFactory<TestCaseFactory> */
    use Auditable, HasFactory, SoftDeletes;

    /** @var list<string> */
    protected array $auditExclude = ['search_vector'];

    protected $attributes = [
        'case_template_id' => null,
        'external_id' => null,
        'description' => null,
        'preconditions' => null,
        'expected_result' => null,
        'content_mode' => 'steps',
        'type' => 'other',
        'priority' => 'medium',
        'automation_status' => 'automation_not_required',
        'custom_values' => '{}',
        'is_parameterized' => false,
    ];

    protected function casts(): array
    {
        return [
            'content_mode' => ContentMode::class,
            'type' => TestCaseType::class,
            'priority' => TestCasePriority::class,
            'automation_status' => AutomationStatus::class,
            'custom_values' => 'array',
            'is_parameterized' => 'boolean',
        ];
    }

    public function owningProject(): Project
    {
        return $this->project;
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(Folder::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(CaseTemplate::class, 'case_template_id');
    }

    public function bugs(): HasMany
    {
        return $this->hasMany(Bug::class);
    }

    public function steps(): HasMany
    {
        return $this->hasMany(TestCaseStep::class)->orderBy('position');
    }

    public function tags(): MorphToMany
    {
        return $this->morphToMany(Tag::class, 'taggable')->orderBy('name');
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->latest('id');
    }

    public function comments(): MorphMany
    {
        return $this->morphMany(Comment::class, 'commentable');
    }

    public function runCases(): HasMany
    {
        return $this->hasMany(TestRunCase::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by')->withTrashed();
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by')->withTrashed();
    }
}
