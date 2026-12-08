<?php

use App\Enums\SessionEntryType;
use App\Enums\SessionStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * M9: sesi exploratory testing (charter, timebox, timer), tester, dan catatan bertimestamp.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exploratory_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('charter');
            $table->text('areas')->nullable();
            $table->unsignedSmallInteger('timebox_minutes')->default(60);
            $table->string('status', 20)->default(SessionStatus::Planned->value);
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            // detik yang sudah berjalan sebelum jeda terakhir; timer_resumed_at terisi saat timer berjalan
            $table->unsignedInteger('elapsed_seconds')->default(0);
            $table->timestamp('timer_resumed_at', 3)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['project_id', 'status']);
        });
        DB::statement('ALTER TABLE exploratory_sessions ADD CONSTRAINT exploratory_sessions_status_check CHECK ('.SessionStatus::checkConstraint('status').')');
        DB::statement('ALTER TABLE exploratory_sessions ADD CONSTRAINT exploratory_sessions_timebox_check CHECK (timebox_minutes BETWEEN 1 AND 1440)');
        DB::statement(<<<'SQL'
            ALTER TABLE exploratory_sessions ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
                setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                setweight(to_tsvector('simple', coalesce(charter, '') || ' ' || coalesce(areas, '')), 'B')
            ) STORED
        SQL);
        DB::statement('CREATE INDEX exploratory_sessions_search_vector_gin ON exploratory_sessions USING GIN (search_vector)');

        Schema::create('exploratory_session_testers', function (Blueprint $table) {
            $table->foreignId('exploratory_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('joined_at')->useCurrent();

            $table->primary(['exploratory_session_id', 'user_id']);
            $table->index('user_id');
        });

        Schema::create('exploratory_session_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exploratory_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('type', 20)->default(SessionEntryType::Note->value);
            $table->text('body');
            // detik sejak sesi dimulai (waktu timer), bukan jam dinding
            $table->unsignedInteger('offset_seconds')->default(0);
            $table->foreignId('converted_test_case_id')->nullable()->constrained('test_cases')->nullOnDelete();
            // presisi milidetik agar polling `?since=` tidak melewatkan perubahan di detik yang sama
            $table->timestamps(3);
            $table->softDeletes(precision: 3);

            $table->index(['exploratory_session_id', 'updated_at']);
        });
        DB::statement('ALTER TABLE exploratory_session_entries ADD CONSTRAINT exploratory_session_entries_type_check CHECK ('.SessionEntryType::checkConstraint('type').')');
        DB::statement(<<<'SQL'
            ALTER TABLE exploratory_session_entries ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
                to_tsvector('simple', coalesce(body, ''))
            ) STORED
        SQL);
        DB::statement('CREATE INDEX exploratory_session_entries_search_vector_gin ON exploratory_session_entries USING GIN (search_vector)');

        Schema::table('bugs', function (Blueprint $table) {
            $table->foreign('exploratory_session_entry_id')->references('id')->on('exploratory_session_entries')->nullOnDelete();
            $table->index('exploratory_session_entry_id');
        });
    }

    public function down(): void
    {
        Schema::table('bugs', function (Blueprint $table) {
            $table->dropForeign(['exploratory_session_entry_id']);
            $table->dropIndex(['exploratory_session_entry_id']);
        });
        Schema::dropIfExists('exploratory_session_entries');
        Schema::dropIfExists('exploratory_session_testers');
        Schema::dropIfExists('exploratory_sessions');
    }
};
