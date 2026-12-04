<?php

use App\Enums\AutomationStatus;
use App\Enums\ContentMode;
use App\Enums\CustomFieldType;
use App\Enums\TestCasePriority;
use App\Enums\TestCaseType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('folders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('folders')->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['project_id', 'parent_id', 'position']);
        });

        Schema::create('custom_fields', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('key', 60);
            $table->string('label');
            $table->string('type', 20);
            $table->jsonb('options')->default('[]');
            $table->boolean('is_required')->default(false);
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();

            $table->unique(['project_id', 'key']);
        });
        DB::statement('ALTER TABLE custom_fields ADD CONSTRAINT custom_fields_type_check CHECK ('.CustomFieldType::checkConstraint('type').')');

        Schema::create('case_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->boolean('is_default')->default(false);
            $table->timestamps();

            $table->index('project_id');
        });
        // Maksimal satu template default per project
        DB::statement('CREATE UNIQUE INDEX case_templates_one_default_per_project ON case_templates (project_id) WHERE is_default');

        Schema::create('case_template_fields', function (Blueprint $table) {
            $table->id();
            $table->foreignId('case_template_id')->constrained()->cascadeOnDelete();
            $table->foreignId('custom_field_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position')->default(0);

            $table->unique(['case_template_id', 'custom_field_id']);
        });

        Schema::create('test_cases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('folder_id')->constrained()->cascadeOnDelete();
            $table->foreignId('case_template_id')->nullable()->constrained()->nullOnDelete();
            $table->string('external_id')->nullable();
            $table->string('title');
            $table->text('description')->nullable();
            $table->text('preconditions')->nullable();
            $table->text('expected_result')->nullable();
            $table->string('content_mode', 10)->default(ContentMode::Steps->value);
            $table->string('type', 30)->default(TestCaseType::Other->value);
            $table->string('priority', 10)->default(TestCasePriority::Medium->value);
            $table->string('automation_status', 30)->default(AutomationStatus::NotRequired->value);
            $table->jsonb('custom_values')->default('{}');
            $table->boolean('is_parameterized')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['folder_id', 'deleted_at']);
            $table->index(['project_id', 'priority']);
            $table->index(['project_id', 'type']);
        });

        DB::statement('ALTER TABLE test_cases ADD CONSTRAINT test_cases_content_mode_check CHECK ('.ContentMode::checkConstraint('content_mode').')');
        DB::statement('ALTER TABLE test_cases ADD CONSTRAINT test_cases_type_check CHECK ('.TestCaseType::checkConstraint('type').')');
        DB::statement('ALTER TABLE test_cases ADD CONSTRAINT test_cases_priority_check CHECK ('.TestCasePriority::checkConstraint('priority').')');
        DB::statement('ALTER TABLE test_cases ADD CONSTRAINT test_cases_automation_status_check CHECK ('.AutomationStatus::checkConstraint('automation_status').')');
        DB::statement('CREATE UNIQUE INDEX test_cases_project_external_id_unique ON test_cases (project_id, external_id) WHERE external_id IS NOT NULL AND deleted_at IS NULL');

        // Full-text search (konfigurasi 'simple': data campuran Indonesia/Inggris). HTML dibuang dulu.
        DB::statement(<<<'SQL'
            ALTER TABLE test_cases ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
                setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                setweight(to_tsvector('simple', coalesce(external_id, '')), 'A') ||
                setweight(to_tsvector('simple', regexp_replace(coalesce(description, ''), '<[^>]+>', ' ', 'g')), 'B') ||
                setweight(to_tsvector('simple', regexp_replace(coalesce(preconditions, '') || ' ' || coalesce(expected_result, ''), '<[^>]+>', ' ', 'g')), 'C')
            ) STORED
        SQL);
        DB::statement('CREATE INDEX test_cases_search_vector_gin ON test_cases USING GIN (search_vector)');

        Schema::create('test_case_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('test_case_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position');
            $table->text('action');
            $table->text('expected')->nullable();
            $table->timestamps();

            $table->index(['test_case_id', 'position']);
        });

        Schema::create('attachments', function (Blueprint $table) {
            $table->id();
            $table->morphs('attachable');
            $table->foreignId('project_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('disk', 40);
            $table->string('path');
            $table->string('original_name');
            $table->string('mime_type', 150)->nullable();
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->string('title')->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('comments', function (Blueprint $table) {
            $table->id();
            $table->morphs('commentable');
            $table->foreignId('project_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('comments');
        Schema::dropIfExists('attachments');
        Schema::dropIfExists('test_case_steps');
        Schema::dropIfExists('test_cases');
        Schema::dropIfExists('case_template_fields');
        Schema::dropIfExists('case_templates');
        Schema::dropIfExists('custom_fields');
        Schema::dropIfExists('folders');
    }
};
