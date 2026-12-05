<?php

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\TestCasePriority;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bugs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            // nomor urut per project (#1, #2, ...), juga dipakai di halaman publik
            $table->unsignedInteger('number');
            $table->string('title');
            $table->text('description')->nullable();
            $table->text('steps_to_reproduce')->nullable();
            $table->text('expected_result')->nullable();
            $table->text('actual_result')->nullable();
            $table->string('severity', 10)->default(BugSeverity::Major->value);
            $table->string('priority', 10)->default(TestCasePriority::Medium->value);
            $table->string('status', 20)->default(BugStatus::Open->value);
            $table->string('environment')->nullable();
            $table->foreignId('reporter_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('folder_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('test_case_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('test_run_case_id')->nullable()->constrained()->nullOnDelete();
            // FK ke exploratory_session_entries ditambahkan di M9
            $table->unsignedBigInteger('exploratory_session_entry_id')->nullable();
            $table->boolean('is_public')->default(false);
            $table->text('public_summary')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['project_id', 'number']);
            $table->index(['project_id', 'is_public', 'status']);
            $table->index('assignee_id');
            $table->index('test_run_case_id');
            $table->index('test_case_id');
        });
        DB::statement('ALTER TABLE bugs ADD CONSTRAINT bugs_severity_check CHECK ('.BugSeverity::checkConstraint('severity').')');
        DB::statement('ALTER TABLE bugs ADD CONSTRAINT bugs_priority_check CHECK ('.TestCasePriority::checkConstraint('priority').')');
        DB::statement('ALTER TABLE bugs ADD CONSTRAINT bugs_status_check CHECK ('.BugStatus::checkConstraint('status').')');
        DB::statement(<<<'SQL'
            ALTER TABLE bugs ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
                setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                setweight(to_tsvector('simple', regexp_replace(coalesce(description, ''), '<[^>]+>', ' ', 'g')), 'B') ||
                setweight(to_tsvector('simple', regexp_replace(
                    coalesce(steps_to_reproduce, '') || ' ' || coalesce(expected_result, '') || ' ' ||
                    coalesce(actual_result, '') || ' ' || coalesce(environment, ''), '<[^>]+>', ' ', 'g')), 'C')
            ) STORED
        SQL);
        DB::statement('CREATE INDEX bugs_search_vector_gin ON bugs USING GIN (search_vector)');
    }

    public function down(): void
    {
        Schema::dropIfExists('bugs');
    }
};
