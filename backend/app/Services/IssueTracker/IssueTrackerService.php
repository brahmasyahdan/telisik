<?php

namespace App\Services\IssueTracker;

use App\Contracts\IssueTracker\IssueTrackerProvider;
use App\Enums\ExternalLinkMode;
use App\Enums\ExternalSyncState;
use App\Enums\IssueTrackerType;
use App\Jobs\SyncExternalIssueLink;
use App\Models\Bug;
use App\Models\ExternalIssueLink;
use App\Models\IssueTrackerConnection;
use App\Models\Project;
use App\Models\User;
use App\Support\IssueTracker\ExternalIssue;
use App\Support\IssueTracker\IssueTrackerException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Domain integrasi issue tracker: kirim bug (buat issue / tambah komentar), sinkron status
 * (webhook & polling). Panggilan ke tracker selalu lewat adapter `IssueTrackerProvider`.
 */
class IssueTrackerService
{
    public function __construct(
        private readonly IssueTrackerManager $manager,
        private readonly BugIssueComposer $composer,
    ) {}

    public function connectionFor(Project $project, IssueTrackerType $type = IssueTrackerType::Jira): ?IssueTrackerConnection
    {
        return $project->issueTrackerConnections()->where('provider', $type->value)->first();
    }

    /**
     * Antrekan pengiriman bug ke tracker. Mengembalikan tautan berstatus `pending`.
     */
    public function push(Bug $bug, IssueTrackerConnection $connection, ExternalLinkMode $mode, ?string $issueKey, bool $includeAttachments, User $user): ExternalIssueLink
    {
        $provider = Str::headline($connection->provider->value);
        if (! $connection->isUsable()) {
            throw ValidationException::withMessages(['mode' => __('telisik.tracker.not_enabled', ['provider' => $provider])]);
        }

        $link = DB::transaction(function () use ($bug, $connection, $mode, $issueKey, $includeAttachments, $user, $provider) {
            Bug::query()->whereKey($bug->id)->lockForUpdate()->value('id');

            $existing = $bug->externalLinks()
                ->where('issue_tracker_connection_id', $connection->id)
                ->where('mode', $mode->value)
                ->when($mode === ExternalLinkMode::Comment, fn ($q) => $q->where('external_key', $issueKey))
                ->first();

            if ($existing?->sync_state === ExternalSyncState::Pending) {
                throw ValidationException::withMessages(['mode' => __('telisik.tracker.already_pending', ['provider' => $provider])]);
            }
            if ($mode === ExternalLinkMode::Create && $existing?->external_key !== null) {
                throw ValidationException::withMessages(['mode' => __('telisik.tracker.already_created', ['provider' => $provider, 'key' => $existing->external_key])]);
            }

            $link = $existing ?? new ExternalIssueLink([
                'issue_tracker_connection_id' => $connection->id,
                'project_id' => $bug->project_id,
                'mode' => $mode,
                'external_key' => $mode === ExternalLinkMode::Comment ? $issueKey : null,
                'external_url' => $mode === ExternalLinkMode::Comment ? $connection->browseUrl((string) $issueKey) : null,
                'created_by' => $user->id,
            ]);
            $link->linkable()->associate($bug);
            if ($mode === ExternalLinkMode::Comment) {
                // kirim ulang ke issue yang sama = komentar baru; lampiran yang sudah terunggah tidak diulang
                $link->putMeta('comment_id', null);
            }
            $link->forceFill([
                'include_attachments' => $includeAttachments,
                'sync_state' => ExternalSyncState::Pending,
                'last_error' => null,
                'attempts' => 0,
            ])->save();

            return $link;
        });

        SyncExternalIssueLink::dispatch($link)->afterCommit();

        return $link;
    }

    public function retry(ExternalIssueLink $link): ExternalIssueLink
    {
        if ($link->sync_state !== ExternalSyncState::Failed) {
            throw ValidationException::withMessages(['link' => __('telisik.tracker.retry_only_failed')]);
        }
        $link->forceFill(['sync_state' => ExternalSyncState::Pending, 'last_error' => null, 'attempts' => 0])->save();
        SyncExternalIssueLink::dispatch($link)->afterCommit();

        return $link;
    }

    /**
     * Jalankan sinkronisasi satu tautan (dipanggil dari queued job). Setiap langkah dicatat di
     * `meta` agar percobaan ulang tidak membuat issue/komentar/lampiran ganda.
     *
     * @throws IssueTrackerException
     */
    public function sync(ExternalIssueLink $link): void
    {
        $bug = $link->linkable;
        if (! $bug instanceof Bug) {
            throw new IssueTrackerException(__('telisik.tracker.bug_missing'));
        }
        $connection = $link->tracker;
        if (! $connection->isUsable()) {
            throw new IssueTrackerException(__('telisik.tracker.not_enabled', ['provider' => Str::headline($connection->provider->value)]));
        }
        $provider = $this->manager->for($connection);

        if ($link->mode === ExternalLinkMode::Create && $link->external_key === null) {
            $issue = $provider->createIssue($this->composer->compose($bug, $connection, ExternalLinkMode::Create));
            $link->forceFill([
                'external_key' => $issue->key,
                'external_id' => $issue->id,
                'external_url' => $issue->url,
                'external_status' => $issue->status,
            ])->save();
        }

        if ($link->mode === ExternalLinkMode::Comment && $link->metaValue('comment_id') === null) {
            $commentId = $provider->addComment((string) $link->external_key, $this->composer->compose($bug, $connection, ExternalLinkMode::Comment));
            $link->putMeta('comment_id', $commentId);
            $link->save();
            try {
                if ($issue = $provider->fetchIssues([(string) $link->external_key])[0] ?? null) {
                    $this->applyIssue($link, $issue);
                }
            } catch (IssueTrackerException) {
                // status menyusul lewat polling
            }
        }

        if ($link->include_attachments) {
            $this->uploadAttachments($link, $bug, $provider);
        }

        $link->forceFill([
            'sync_state' => ExternalSyncState::Synced,
            'last_error' => null,
            'last_synced_at' => now(),
        ])->save();
    }

    public function markFailed(ExternalIssueLink $link, string $message): void
    {
        $link->forceFill([
            'sync_state' => ExternalSyncState::Failed,
            'last_error' => Str::limit($message, 2000),
        ])->save();
    }

    /**
     * Terapkan data issue terbaru. Status bug lokal hanya diubah untuk issue yang dibuat dari bug
     * ini (mode create) dan bila status eksternal ada di mapping.
     *
     * @return bool status bug berubah
     */
    public function applyIssue(ExternalIssueLink $link, ExternalIssue $issue): bool
    {
        $link->forceFill([
            'external_key' => $issue->key,
            'external_id' => $issue->id ?? $link->external_id,
            'external_url' => $issue->url ?? $link->external_url,
            'external_status' => $issue->status ?? $link->external_status,
            'last_synced_at' => now(),
        ])->save();

        $bug = $link->linkable;
        if ($link->mode !== ExternalLinkMode::Create || ! $bug instanceof Bug) {
            return false;
        }

        $status = $link->tracker->localStatusFor($issue->status);
        if ($status === null || $status === $bug->status) {
            return false;
        }
        $bug->status = $status;
        $bug->save();

        return true;
    }

    /**
     * Polling status semua issue tertaut milik koneksi.
     *
     * @return int jumlah bug yang statusnya berubah
     */
    public function poll(IssueTrackerConnection $connection): int
    {
        $provider = $this->manager->for($connection);
        $changed = 0;

        try {
            $connection->links()
                ->whereNotNull('external_key')
                ->whereHasMorph('linkable', [Bug::class])
                ->with(['linkable', 'tracker'])
                ->chunkById(100, function ($links) use ($provider, &$changed) {
                    $issues = $provider->fetchIssues($links->map(fn (ExternalIssueLink $l) => $l->external_id ?? $l->external_key)->all());
                    foreach ($links as $link) {
                        $issue = $this->matchIssue($link, $issues);
                        if ($issue !== null && $this->applyIssue($link, $issue)) {
                            $changed++;
                        }
                    }
                });
        } catch (IssueTrackerException $e) {
            $connection->recordError($e->getMessage());

            throw $e;
        }

        $connection->forceFill(['last_polled_at' => now(), 'last_error' => null, 'last_error_at' => null])->saveQuietly();

        return $changed;
    }

    /**
     * Proses payload webhook yang sudah terverifikasi.
     *
     * @param  array<string, mixed>  $payload
     * @return int jumlah tautan yang diperbarui
     */
    public function handleWebhook(IssueTrackerConnection $connection, array $payload): int
    {
        $issue = $this->manager->for($connection)->issueFromWebhook($payload);
        if ($issue === null) {
            return 0;
        }

        $links = $connection->links()
            ->where(fn ($q) => $q->where('external_key', $issue->key)
                ->when($issue->id !== null, fn ($q) => $q->orWhere('external_id', $issue->id)))
            ->with(['linkable', 'tracker'])
            ->get();

        foreach ($links as $link) {
            $this->applyIssue($link, $issue);
        }

        return $links->count();
    }

    /**
     * @param  list<ExternalIssue>  $issues
     */
    private function matchIssue(ExternalIssueLink $link, array $issues): ?ExternalIssue
    {
        foreach ($issues as $issue) {
            if (($link->external_id !== null && $issue->id === $link->external_id) || $issue->key === $link->external_key) {
                return $issue;
            }
        }

        return null;
    }

    private function uploadAttachments(ExternalIssueLink $link, Bug $bug, IssueTrackerProvider $provider): void
    {
        $uploaded = $link->metaValue('uploaded_attachment_ids', []);

        foreach ($bug->attachments()->reorder('id')->get() as $attachment) {
            if (in_array($attachment->id, $uploaded, true)) {
                continue;
            }
            $stream = Storage::disk($attachment->disk)->readStream($attachment->path);
            if ($stream === null) {
                continue;
            }
            try {
                $provider->attachFile((string) $link->external_key, $attachment->original_name, $stream);
            } finally {
                if (is_resource($stream)) {
                    fclose($stream);
                }
            }
            $uploaded[] = $attachment->id;
            $link->putMeta('uploaded_attachment_ids', $uploaded);
            $link->save();
        }
    }
}
