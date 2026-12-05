<?php

use App\Enums\ExternalLinkMode;
use App\Enums\ExternalSyncState;
use App\Enums\IssueTrackerType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('issue_tracker_connections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('provider', 20);
            $table->boolean('is_enabled')->default(false);
            $table->string('base_url')->nullable();
            $table->string('email')->nullable();
            // terenkripsi (encrypted cast), tidak pernah dikirim ke frontend
            $table->text('api_token')->nullable();
            $table->string('project_key', 50)->nullable();
            $table->string('issue_type', 100)->nullable();
            // {"critical":"Highest","major":"High",...}
            $table->jsonb('severity_priority_map')->default('{}');
            // [{"external":"Done","status":"resolved"}, ...]
            $table->jsonb('status_map')->default('[]');
            $table->text('webhook_secret')->nullable();
            $table->timestamp('last_polled_at')->nullable();
            $table->text('last_error')->nullable();
            $table->timestamp('last_error_at')->nullable();
            $table->timestamps();

            $table->unique(['project_id', 'provider']);
        });
        DB::statement('ALTER TABLE issue_tracker_connections ADD CONSTRAINT issue_tracker_connections_provider_check CHECK ('.IssueTrackerType::checkConstraint('provider').')');

        Schema::create('external_issue_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('issue_tracker_connection_id')->constrained()->cascadeOnDelete();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->morphs('linkable');
            $table->string('mode', 10);
            $table->string('external_key', 100)->nullable();
            $table->string('external_id', 100)->nullable();
            $table->string('external_url')->nullable();
            $table->string('external_status', 100)->nullable();
            $table->string('sync_state', 10)->default(ExternalSyncState::Pending->value);
            $table->boolean('include_attachments')->default(true);
            // progres sinkronisasi agar retry tidak menduplikasi (comment_id, uploaded_attachment_ids)
            $table->jsonb('meta')->default('{}');
            $table->text('last_error')->nullable();
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('last_synced_at')->nullable();
            $table->timestamps();

            $table->index(['issue_tracker_connection_id', 'external_key']);
            $table->index(['issue_tracker_connection_id', 'external_id']);
        });
        DB::statement('ALTER TABLE external_issue_links ADD CONSTRAINT external_issue_links_mode_check CHECK ('.ExternalLinkMode::checkConstraint('mode').')');
        DB::statement('ALTER TABLE external_issue_links ADD CONSTRAINT external_issue_links_sync_state_check CHECK ('.ExternalSyncState::checkConstraint('sync_state').')');
    }

    public function down(): void
    {
        Schema::dropIfExists('external_issue_links');
        Schema::dropIfExists('issue_tracker_connections');
    }
};
