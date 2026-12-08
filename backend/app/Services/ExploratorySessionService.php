<?php

namespace App\Services;

use App\Enums\SessionEntryType;
use App\Enums\SessionStatus;
use App\Models\ExploratorySession;
use App\Models\ExploratorySessionEntry;
use App\Models\Project;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Sesi exploratory testing: timer (mulai/jeda/selesai), tester, catatan, dan konversi temuan.
 */
class ExploratorySessionService
{
    public function __construct(
        private readonly TestCaseService $cases,
        private readonly AttachmentService $attachments,
    ) {}

    /**
     * Buat sesi (status planned). Pembuat otomatis menjadi tester.
     *
     * @param  array<string, mixed>  $data  input tervalidasi (boleh berisi tester_ids & tag_ids)
     */
    public function create(Project $project, array $data, User $user): ExploratorySession
    {
        return DB::transaction(function () use ($project, $data, $user) {
            $session = new ExploratorySession(Arr::only($data, (new ExploratorySession)->getFillable()));
            $session->project_id = $project->id;
            $session->created_by = $user->id;
            $session->save();

            $this->syncTesters($session, [$user->id, ...($data['tester_ids'] ?? [])]);
            if (isset($data['tag_ids'])) {
                $this->syncTags($session, $data['tag_ids']);
            }

            return $session;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(ExploratorySession $session, array $data): ExploratorySession
    {
        return DB::transaction(function () use ($session, $data) {
            $session->update(Arr::only($data, $session->getFillable()));
            if (array_key_exists('tester_ids', $data)) {
                $this->syncTesters($session, $data['tester_ids'] ?? []);
            }
            if (array_key_exists('tag_ids', $data)) {
                $this->syncTags($session, $data['tag_ids'] ?? []);
            }

            return $session;
        });
    }

    /**
     * Samakan daftar tester. Tester baru harus anggota project; tester lama (mis. admin yang ikut
     * menulis catatan) boleh dipertahankan. Waktu bergabung tester lama tidak berubah.
     *
     * @param  list<int>  $userIds
     */
    public function syncTesters(ExploratorySession $session, array $userIds): void
    {
        $userIds = array_values(array_unique(array_map('intval', $userIds)));
        $existing = $session->testers()->pluck('users.id')->map(fn ($id) => (int) $id)->all();
        $project = $session->project;

        $added = array_values(array_diff($userIds, $existing));
        $users = User::whereKey($added)->get();
        if ($users->count() !== count($added) || $users->contains(fn (User $u) => $project->roleOf($u) === null)) {
            throw ValidationException::withMessages(['tester_ids' => __('validation.exists', ['attribute' => 'tester_ids'])]);
        }

        $session->testers()->detach(array_diff($existing, $userIds));
        $session->testers()->attach(array_fill_keys($added, ['joined_at' => now()]));
    }

    /** Tambahkan user sebagai tester bila belum (mis. saat menulis catatan pertama). */
    public function join(ExploratorySession $session, User $user): void
    {
        if (! $session->testers()->whereKey($user->id)->exists()) {
            $session->testers()->attach($user->id, ['joined_at' => now()]);
        }
    }

    /**
     * Mulai atau lanjutkan timer. Sesi yang sudah selesai dibuka kembali.
     */
    public function start(ExploratorySession $session): ExploratorySession
    {
        if ($session->isRunning()) {
            return $session;
        }

        $session->status = SessionStatus::InProgress;
        $session->started_at ??= now();
        $session->completed_at = null;
        $session->timer_resumed_at = now();
        $session->save();

        return $session;
    }

    /** Jeda timer; waktu yang sudah berjalan disimpan. */
    public function pause(ExploratorySession $session): ExploratorySession
    {
        if (! $session->isRunning()) {
            return $session;
        }

        $session->elapsed_seconds = $session->elapsedSecondsAt(now());
        $session->timer_resumed_at = null;
        $session->save();

        return $session;
    }

    /** Selesaikan sesi: timer berhenti dan durasi akhir disimpan. */
    public function complete(ExploratorySession $session): ExploratorySession
    {
        if ($session->status === SessionStatus::Completed) {
            return $session;
        }

        $session->elapsed_seconds = $session->elapsedSecondsAt(now());
        $session->timer_resumed_at = null;
        $session->status = SessionStatus::Completed;
        $session->completed_at = now();
        $session->save();

        return $session;
    }

    /**
     * Catat temuan pada posisi timer saat ini. Hanya untuk sesi yang sedang berlangsung
     * (berjalan atau dijeda). Penulis otomatis menjadi tester.
     *
     * @param  array<string, mixed>  $data
     */
    public function addEntry(ExploratorySession $session, array $data, User $author): ExploratorySessionEntry
    {
        if ($session->status !== SessionStatus::InProgress) {
            throw ValidationException::withMessages(['session' => __('telisik.sessions.not_in_progress')]);
        }

        return DB::transaction(function () use ($session, $data, $author) {
            $entry = new ExploratorySessionEntry([
                'type' => $data['type'] ?? SessionEntryType::Note->value,
                'body' => trim((string) $data['body']),
            ]);
            $entry->exploratory_session_id = $session->id;
            $entry->author_id = $author->id;
            $entry->offset_seconds = $session->elapsedSecondsAt(now());
            $entry->save();

            $this->join($session, $author);
            $session->touch();

            return $entry;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateEntry(ExploratorySessionEntry $entry, array $data): ExploratorySessionEntry
    {
        $attributes = Arr::only($data, ['type', 'body']);
        if (array_key_exists('body', $attributes)) {
            $attributes['body'] = trim((string) $attributes['body']);
        }
        $entry->update($attributes);

        return $entry;
    }

    /**
     * Jadikan catatan sebuah test case (konten teks) di folder yang dipilih; lampiran catatan ikut
     * disalin. Satu catatan hanya bisa dikonversi sekali selama test case-nya masih ada.
     *
     * @param  array{folder_id: int, title?: string|null, priority?: string|null}  $data
     */
    public function convertToTestCase(ExploratorySessionEntry $entry, array $data, User $user): ExploratorySessionEntry
    {
        $entry->loadMissing('convertedTestCase', 'session.project');
        if ($entry->convertedTestCase && ! $entry->convertedTestCase->trashed()) {
            throw ValidationException::withMessages(['entry' => __('telisik.sessions.already_converted')]);
        }

        $folder = $entry->session->project->folders()->find($data['folder_id']);
        if (! $folder) {
            throw ValidationException::withMessages(['folder_id' => __('validation.exists', ['attribute' => 'folder_id'])]);
        }

        return DB::transaction(function () use ($entry, $data, $folder, $user) {
            $title = trim((string) ($data['title'] ?? '')) ?: $entry->suggestedTitle();
            $case = $this->cases->create($folder, array_filter([
                'title' => $title,
                'description' => $entry->bodyAsHtml().$entry->contextHtml(),
                'content_mode' => 'text',
                'priority' => $data['priority'] ?? null,
            ], fn ($value) => $value !== null), $user);

            foreach ($entry->attachments()->get() as $attachment) {
                $this->attachments->copy($attachment, $case, $user);
            }

            $entry->converted_test_case_id = $case->id;
            $entry->save();

            return $entry;
        });
    }

    /**
     * Ringkasan sesi: durasi, jumlah catatan per jenis, bug & test case hasil konversi, tester
     * (`testers.*.user` berupa model User; controller mengubahnya menjadi UserResource).
     *
     * @return array<string, mixed>
     */
    public function summary(ExploratorySession $session): array
    {
        $entries = $session->entries();
        $counts = (clone $entries)->selectRaw('type, count(*) as total')->groupBy('type')->pluck('total', 'type');
        $byAuthor = (clone $entries)->selectRaw('author_id, count(*) as total')->groupBy('author_id')->pluck('total', 'author_id');

        $elapsed = $session->elapsedSecondsAt(now());
        $timebox = $session->timebox_minutes * 60;

        return [
            'elapsed_seconds' => $elapsed,
            'timebox_seconds' => $timebox,
            'is_over_timebox' => $elapsed > $timebox,
            'entry_counts' => collect(SessionEntryType::values())->mapWithKeys(fn ($type) => [$type => (int) ($counts[$type] ?? 0)])->all(),
            'total_entries' => (int) $counts->sum(),
            'bugs' => $session->bugs()->orderBy('number')->get()->map(fn ($bug) => [
                'id' => $bug->id,
                'number' => $bug->number,
                'title' => $bug->title,
                'status' => $bug->status,
                'severity' => $bug->severity,
                'entry_id' => $bug->exploratory_session_entry_id,
            ])->values()->all(),
            'test_cases' => (clone $entries)->whereNotNull('converted_test_case_id')->with('convertedTestCase')->orderBy('id')->get()
                ->filter(fn (ExploratorySessionEntry $entry) => $entry->convertedTestCase !== null)
                ->map(fn (ExploratorySessionEntry $entry) => [
                    'id' => $entry->convertedTestCase->id,
                    'title' => $entry->convertedTestCase->title,
                    'folder_id' => $entry->convertedTestCase->folder_id,
                    'is_deleted' => $entry->convertedTestCase->trashed(),
                    'entry_id' => $entry->id,
                ])->values()->all(),
            'testers' => $session->testers->map(fn (User $tester) => [
                'user' => $tester,
                'joined_at' => $tester->pivot->joined_at ? (string) $tester->pivot->joined_at : null,
                'entries_count' => (int) ($byAuthor[$tester->id] ?? 0),
            ])->values()->all(),
        ];
    }

    /**
     * @param  list<int>  $tagIds
     */
    private function syncTags(ExploratorySession $session, array $tagIds): void
    {
        $tagIds = array_values(array_unique(array_map('intval', $tagIds)));
        $valid = Tag::where('project_id', $session->project_id)->whereKey($tagIds)->pluck('id')->all();
        if (count($valid) !== count($tagIds)) {
            throw ValidationException::withMessages(['tag_ids' => __('validation.exists', ['attribute' => 'tag_ids'])]);
        }
        $session->tags()->sync($valid);
    }
}
