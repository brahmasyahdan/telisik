<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tautan banyak-ke-banyak bug <-> run case: satu bug dapat menyebabkan kegagalan di beberapa
 * run case (run berbeda atau case berbeda). Kolom bugs.test_run_case_id tetap menyimpan asal bug.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bug_run_case', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bug_id')->constrained()->cascadeOnDelete();
            $table->foreignId('test_run_case_id')->constrained()->cascadeOnDelete();
            $table->foreignId('linked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['bug_id', 'test_run_case_id']);
            $table->index('test_run_case_id');
        });

        // Bug yang sudah dibuat dari run case otomatis tertaut ke run case asalnya.
        DB::statement(<<<'SQL'
            INSERT INTO bug_run_case (bug_id, test_run_case_id, linked_by, created_at, updated_at)
            SELECT id, test_run_case_id, reporter_id, created_at, created_at
            FROM bugs
            WHERE test_run_case_id IS NOT NULL
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('bug_run_case');
    }
};
