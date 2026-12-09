<?php

use App\Enums\ReportChartType;
use App\Enums\ReportMetric;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('saved_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('metric', 40);
            $table->string('chart_type', 20);
            // period, from, to, interval, run_ids, tag_ids
            $table->jsonb('filters')->default('{}');
            $table->boolean('is_shared')->default(false);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['project_id', 'deleted_at', 'is_shared']);
            $table->index(['owner_id', 'deleted_at']);
        });
        DB::statement('ALTER TABLE saved_reports ADD CONSTRAINT saved_reports_metric_check CHECK ('.ReportMetric::checkConstraint('metric').')');
        DB::statement('ALTER TABLE saved_reports ADD CONSTRAINT saved_reports_chart_type_check CHECK ('.ReportChartType::checkConstraint('chart_type').')');
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_reports');
    }
};
