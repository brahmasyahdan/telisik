<?php

use App\Enums\RunCaseStatus;
use App\Enums\TestRunSource;
use App\Enums\TestRunStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('test_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('status', 20)->default(TestRunStatus::New->value);
            $table->string('source', 10)->default(TestRunSource::Manual->value);
            $table->date('due_date')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['project_id', 'deleted_at', 'updated_at']);
        });
        DB::statement('ALTER TABLE test_runs ADD CONSTRAINT test_runs_status_check CHECK ('.TestRunStatus::checkConstraint('status').')');
        DB::statement('ALTER TABLE test_runs ADD CONSTRAINT test_runs_source_check CHECK ('.TestRunSource::checkConstraint('source').')');

        Schema::create('test_run_cases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('test_run_id')->constrained()->cascadeOnDelete();
            $table->foreignId('test_case_id')->constrained()->cascadeOnDelete();
            // FK ke test_case_dataset_rows ditambahkan di M11 (test case berparameter)
            $table->unsignedBigInteger('dataset_row_id')->nullable();
            $table->jsonb('parameters')->default('{}');
            $table->string('status', 20)->default(RunCaseStatus::Untested->value);
            $table->foreignId('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('last_executed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('last_executed_at')->nullable();
            $table->timestamps();

            $table->index(['test_run_id', 'status']);
            $table->index('assignee_id');
        });
        DB::statement('ALTER TABLE test_run_cases ADD CONSTRAINT test_run_cases_status_check CHECK ('.RunCaseStatus::checkConstraint('status').')');
        DB::statement('CREATE UNIQUE INDEX test_run_cases_unique_case ON test_run_cases (test_run_id, test_case_id, dataset_row_id) NULLS NOT DISTINCT');

        Schema::create('test_run_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('test_run_case_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20);
            $table->foreignId('executed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('executed_at');
            $table->unsignedInteger('duration_seconds')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();

            $table->index(['test_run_case_id', 'executed_at']);
            $table->index(['executed_by', 'executed_at']);
        });
        DB::statement('ALTER TABLE test_run_results ADD CONSTRAINT test_run_results_status_check CHECK ('.RunCaseStatus::checkConstraint('status').')');
        DB::statement(<<<'SQL'
            ALTER TABLE test_run_results ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
                to_tsvector('simple', regexp_replace(coalesce(note, ''), '<[^>]+>', ' ', 'g'))
            ) STORED
        SQL);
        DB::statement('CREATE INDEX test_run_results_search_vector_gin ON test_run_results USING GIN (search_vector)');
    }

    public function down(): void
    {
        Schema::dropIfExists('test_run_results');
        Schema::dropIfExists('test_run_cases');
        Schema::dropIfExists('test_runs');
    }
};
