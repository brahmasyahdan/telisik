<?php

use App\Models\Attachment;
use App\Models\AuditLog;
use App\Models\Bug;
use App\Models\ExploratorySession;
use App\Models\ExploratorySessionEntry;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id]);
});

/** Buat sesi lewat API sebagai user yang sedang login. */
function createSession(Project $project, array $data = []): array
{
    return test()->postJson("/api/v1/projects/{$project->id}/sessions", $data + [
        'title' => 'Checkout dengan voucher',
        'charter' => 'Jelajahi checkout memakai voucher dan ongkir untuk menemukan salah hitung total.',
        'areas' => 'Keranjang, voucher, ongkir',
        'timebox_minutes' => 45,
    ])->assertCreated()->json('data');
}

it('creates sessions with the creator as tester and validates testers and tags', function () {
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $dev = addMember($this->project, role: 'developer');
    $tag = $this->project->tags()->create(['name' => 'checkout']);

    $session = createSession($this->project, ['tester_ids' => [$dev->id], 'tag_ids' => [$tag->id]]);
    expect($session)
        ->status->toBe('planned')
        ->is_running->toBeFalse()
        ->elapsed_seconds->toBe(0)
        ->timebox_minutes->toBe(45)
        ->and(collect($session['testers'])->pluck('id')->all())->toBe([$reporter->id, $dev->id])
        ->and($session['tags'][0]['name'])->toBe('checkout')
        ->and($session['created_by']['id'])->toBe($reporter->id);

    // tester harus anggota project; tag harus milik project
    $outsider = User::factory()->create();
    $this->postJson("/api/v1/projects/{$this->project->id}/sessions", [
        'title' => 'X', 'charter' => 'Y', 'tester_ids' => [$outsider->id],
    ])->assertUnprocessable()->assertJsonValidationErrors('tester_ids');
    $foreignTag = Project::factory()->create()->tags()->create(['name' => 'lain']);
    $this->postJson("/api/v1/projects/{$this->project->id}/sessions", [
        'title' => 'X', 'charter' => 'Y', 'tag_ids' => [$foreignTag->id],
    ])->assertUnprocessable()->assertJsonValidationErrors('tag_ids');
    $this->postJson("/api/v1/projects/{$this->project->id}/sessions", ['title' => 'Tanpa charter'])
        ->assertUnprocessable()->assertJsonValidationErrors('charter');

    // ganti tester: tester lama yang tetap ada tidak berubah waktu bergabungnya
    $this->putJson("/api/v1/sessions/{$session['id']}/testers", ['user_ids' => [$dev->id]])
        ->assertOk()->assertJsonCount(1, 'data.testers')->assertJsonPath('data.testers.0.id', $dev->id);

    expect(AuditLog::where('auditable_type', 'exploratory_session')->where('event', 'created')->count())->toBe(1);
});

it('lists sessions with filters and hides them from non-members', function () {
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $dev = addMember($this->project, role: 'developer');
    $first = createSession($this->project, ['title' => 'Pembayaran kartu kredit']);
    createSession($this->project, ['title' => 'Pencarian produk', 'charter' => 'Cari dengan kata kunci aneh', 'tester_ids' => [$dev->id]]);
    $this->travel(1)->seconds();
    $this->postJson("/api/v1/sessions/{$first['id']}/start")->assertOk();

    $this->getJson("/api/v1/projects/{$this->project->id}/sessions")
        ->assertOk()->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.title', 'Pembayaran kartu kredit')
        ->assertJsonPath('data.0.entries_count', 0)
        ->assertJsonPath('data.0.bugs_count', 0);
    $this->getJson("/api/v1/projects/{$this->project->id}/sessions?status[]=in_progress")
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $first['id']);
    $this->getJson("/api/v1/projects/{$this->project->id}/sessions?q=aneh")
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Pencarian produk');
    $this->getJson("/api/v1/projects/{$this->project->id}/sessions?tester_id={$dev->id}")
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Pencarian produk');

    actingAsUser();
    $this->getJson("/api/v1/projects/{$this->project->id}/sessions")->assertForbidden();
    $this->getJson("/api/v1/sessions/{$first['id']}")->assertForbidden();
    expect($reporter)->not->toBeNull();
});

it('runs the timer with pause, resume, complete and reopen', function () {
    actingAsUser(addMember($this->project, role: 'reporter'));
    $session = createSession($this->project);
    $this->travelTo(now()->startOfMinute());

    $this->postJson("/api/v1/sessions/{$session['id']}/start")
        ->assertOk()->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.is_running', true);
    $this->travel(10)->minutes();
    $this->getJson("/api/v1/sessions/{$session['id']}")->assertJsonPath('data.elapsed_seconds', 600);

    $this->postJson("/api/v1/sessions/{$session['id']}/pause")
        ->assertOk()->assertJsonPath('data.is_running', false)->assertJsonPath('data.elapsed_seconds', 600);
    // waktu jeda tidak dihitung; jeda dua kali tidak mengubah apa-apa
    $this->travel(30)->minutes();
    $this->postJson("/api/v1/sessions/{$session['id']}/pause")->assertJsonPath('data.elapsed_seconds', 600);

    $this->postJson("/api/v1/sessions/{$session['id']}/start")->assertJsonPath('data.is_running', true);
    $this->travel(5)->minutes();
    $this->postJson("/api/v1/sessions/{$session['id']}/complete")
        ->assertOk()
        ->assertJsonPath('data.status', 'completed')
        ->assertJsonPath('data.is_running', false)
        ->assertJsonPath('data.elapsed_seconds', 900);
    expect(ExploratorySession::find($session['id'])->completed_at)->not->toBeNull();

    // dibuka kembali: durasi melanjutkan dari 15 menit
    $this->postJson("/api/v1/sessions/{$session['id']}/start")->assertJsonPath('data.status', 'in_progress');
    $this->travel(1)->minutes();
    $this->getJson("/api/v1/sessions/{$session['id']}")->assertJsonPath('data.elapsed_seconds', 960)->assertJsonPath('data.completed_at', null);
});

it('records timestamped entries and serves changes for polling', function () {
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $session = createSession($this->project);
    $this->travelTo(now()->startOfMinute());

    $this->postJson("/api/v1/sessions/{$session['id']}/entries", ['body' => 'Belum mulai'])
        ->assertUnprocessable()->assertJsonValidationErrors('session');

    $this->postJson("/api/v1/sessions/{$session['id']}/start");
    $this->travel(754)->seconds();
    $entry = $this->postJson("/api/v1/sessions/{$session['id']}/entries", [
        'type' => 'bug',
        'body' => "  Total tidak berubah setelah voucher dihapus\nLangkah: hapus voucher di keranjang  ",
    ])->assertCreated()
        ->assertJsonPath('data.type', 'bug')
        ->assertJsonPath('data.offset_seconds', 754)
        ->assertJsonPath('data.author.id', $reporter->id)
        ->assertJsonPath('data.body', "Total tidak berubah setelah voucher dihapus\nLangkah: hapus voucher di keranjang")
        ->json('data');
    $this->postJson("/api/v1/sessions/{$session['id']}/entries", ['body' => '   '])->assertJsonValidationErrors('body');
    $this->postJson("/api/v1/sessions/{$session['id']}/entries", ['type' => 'idea', 'body' => 'x'])->assertJsonValidationErrors('type');

    // tester lain yang menulis catatan otomatis ikut menjadi tester
    $dev = actingAsUser(addMember($this->project, role: 'developer'));
    $this->travel(30)->seconds();
    $question = $this->postJson("/api/v1/sessions/{$session['id']}/entries", ['type' => 'question', 'body' => 'Apakah voucher bisa digabung?'])
        ->assertCreated()->json('data');
    $this->getJson("/api/v1/sessions/{$session['id']}")->assertJsonCount(2, 'data.testers')->assertJsonPath('data.entries_count', 2);

    $this->travel(1)->seconds();
    $list = $this->getJson("/api/v1/sessions/{$session['id']}/entries")->assertOk()->assertJsonCount(2, 'data');
    expect($list->json('data.*.id'))->toBe([$entry['id'], $question['id']]);
    $since = $list->json('meta.server_time');

    // polling: hanya yang berubah sejak `since`, termasuk yang dihapus
    $this->travel(5)->seconds();
    $this->getJson("/api/v1/sessions/{$session['id']}/entries?since=".urlencode($since))->assertJsonCount(0, 'data');
    $this->patchJson("/api/v1/session-entries/{$entry['id']}", ['type' => 'observation'])->assertOk()->assertJsonPath('data.type', 'observation');
    $this->deleteJson("/api/v1/session-entries/{$question['id']}")->assertNoContent();
    $changes = $this->getJson("/api/v1/sessions/{$session['id']}/entries?since=".urlencode($since))->assertJsonCount(2, 'data');
    expect(collect($changes->json('data'))->mapWithKeys(fn ($e) => [$e['id'] => $e['is_deleted']])->all())
        ->toBe([$entry['id'] => false, $question['id'] => true]);
});

it('lets only the author or developers change entries', function () {
    $author = actingAsUser(addMember($this->project, role: 'reporter'));
    $session = createSession($this->project);
    $this->postJson("/api/v1/sessions/{$session['id']}/start");
    $entry = $this->postJson("/api/v1/sessions/{$session['id']}/entries", ['body' => 'Catatan saya'])->json('data');

    actingAsUser(addMember($this->project, role: 'reporter'));
    $this->patchJson("/api/v1/session-entries/{$entry['id']}", ['body' => 'Ubah'])->assertForbidden();
    $this->deleteJson("/api/v1/session-entries/{$entry['id']}")->assertForbidden();

    actingAsUser(addMember($this->project, role: 'developer'));
    $this->patchJson("/api/v1/session-entries/{$entry['id']}", ['body' => 'Dirapikan developer'])->assertOk();

    actingAsUser($author);
    $this->deleteJson("/api/v1/session-entries/{$entry['id']}")->assertNoContent();
    expect(ExploratorySessionEntry::withTrashed()->find($entry['id'])->trashed())->toBeTrue();
});

it('turns a finding into bugs with its screenshots and shows them in the summary', function () {
    Storage::fake('local');
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $session = createSession($this->project, ['title' => 'Voucher']);
    $this->travelTo(now()->startOfMinute());
    $this->postJson("/api/v1/sessions/{$session['id']}/start");
    $this->travel(125)->seconds();
    $entry = $this->postJson("/api/v1/sessions/{$session['id']}/entries", [
        'type' => 'bug', 'body' => "Total salah setelah voucher dihapus\n<b>Rp0</b> tampil",
    ])->json('data');
    $this->postJson("/api/v1/sessions/{$session['id']}/entries", ['type' => 'note', 'body' => 'Coba juga di mobile']);

    $before = ExploratorySessionEntry::find($entry['id'])->updated_at;
    $this->travel(1)->seconds();
    $this->post("/api/v1/session-entries/{$entry['id']}/attachments", [
        'files' => [UploadedFile::fake()->image('voucher.png')],
    ], ['Accept' => 'application/json'])->assertCreated();
    expect(ExploratorySessionEntry::find($entry['id'])->updated_at->gt($before))->toBeTrue();

    $this->getJson("/api/v1/session-entries/{$entry['id']}/bugs/draft")
        ->assertOk()
        ->assertJsonPath('data.title', 'Total salah setelah voucher dihapus')
        ->assertJsonPath('data.attachments_count', 1)
        ->assertJsonPath('data.session_id', $session['id'])
        ->assertJsonPath('data.description', '<p>Total salah setelah voucher dihapus<br>&lt;b&gt;Rp0&lt;/b&gt; tampil</p><p><em>Ditemukan pada sesi eksplorasi &quot;Voucher&quot; (menit 02:05).</em></p>');

    // satu temuan bisa menghasilkan beberapa bug
    $bug = $this->postJson("/api/v1/session-entries/{$entry['id']}/bugs", ['severity' => 'critical'])
        ->assertCreated()
        ->assertJsonPath('data.title', 'Total salah setelah voucher dihapus')
        ->assertJsonPath('data.severity', 'critical')
        ->assertJsonPath('data.exploratory_session_entry_id', $entry['id'])
        ->assertJsonPath('data.session_entry.session.title', 'Voucher')
        ->assertJsonPath('data.session_entry.offset_seconds', 125)
        ->assertJsonCount(1, 'data.attachments')
        ->json('data');
    $this->postJson("/api/v1/session-entries/{$entry['id']}/bugs", ['title' => 'Ongkir ikut hilang', 'copy_attachments' => false])
        ->assertCreated()->assertJsonCount(0, 'data.attachments');
    expect(Attachment::where('attachable_type', 'bug')->where('attachable_id', $bug['id'])->count())->toBe(1);

    $this->getJson("/api/v1/sessions/{$session['id']}/entries")
        ->assertJsonCount(2, 'data.0.bugs')->assertJsonCount(1, 'data.0.attachments');

    $this->postJson("/api/v1/sessions/{$session['id']}/complete");
    $this->getJson("/api/v1/sessions/{$session['id']}/summary")
        ->assertOk()
        ->assertJsonPath('data.elapsed_seconds', 126)
        ->assertJsonPath('data.timebox_seconds', 2700)
        ->assertJsonPath('data.is_over_timebox', false)
        ->assertJsonPath('data.entry_counts', ['note' => 1, 'observation' => 0, 'question' => 0, 'bug' => 1])
        ->assertJsonPath('data.total_entries', 2)
        ->assertJsonCount(2, 'data.bugs')
        ->assertJsonPath('data.bugs.0.entry_id', $entry['id'])
        ->assertJsonPath('data.testers.0.user.id', $reporter->id)
        ->assertJsonPath('data.testers.0.entries_count', 2);
    $this->getJson("/api/v1/projects/{$this->project->id}/sessions")->assertJsonPath('data.0.bugs_count', 2);

    // catatan yang dihapus tidak menghapus bug hasil konversinya
    $this->deleteJson("/api/v1/session-entries/{$entry['id']}")->assertNoContent();
    expect(Bug::whereKey($bug['id'])->exists())->toBeTrue();
    $this->getJson("/api/v1/bugs/{$bug['id']}")->assertJsonPath('data.session_entry.is_deleted', true);
});

it('turns a finding into a test case once', function () {
    Storage::fake('local');
    $reporter = actingAsUser(addMember($this->project, role: 'reporter'));
    $session = createSession($this->project);
    $this->postJson("/api/v1/sessions/{$session['id']}/start");
    $entry = $this->postJson("/api/v1/sessions/{$session['id']}/entries", [
        'type' => 'observation', 'body' => "Voucher kedaluwarsa masih bisa dipakai\nPerlu case regresi",
    ])->json('data');
    $this->post("/api/v1/session-entries/{$entry['id']}/attachments", ['files' => [UploadedFile::fake()->image('a.png')]], ['Accept' => 'application/json']);

    // membuat test case butuh Developer+
    $this->postJson("/api/v1/session-entries/{$entry['id']}/test-case", ['folder_id' => $this->folder->id])->assertForbidden();

    actingAsUser(addMember($this->project, role: 'developer'));
    $otherFolder = Folder::factory()->create();
    $this->postJson("/api/v1/session-entries/{$entry['id']}/test-case", ['folder_id' => $otherFolder->id])
        ->assertUnprocessable()->assertJsonValidationErrors('folder_id');

    $converted = $this->postJson("/api/v1/session-entries/{$entry['id']}/test-case", [
        'folder_id' => $this->folder->id, 'priority' => 'high',
    ])->assertOk()
        ->assertJsonPath('data.converted_test_case.title', 'Voucher kedaluwarsa masih bisa dipakai')
        ->assertJsonPath('data.converted_test_case.folder_id', $this->folder->id)
        ->json('data');

    $case = TestCase::findOrFail($converted['converted_test_case']['id']);
    expect($case->priority->value)->toBe('high')
        ->and($case->content_mode->value)->toBe('text')
        ->and($case->description)->toContain('Perlu case regresi')
        ->and($case->attachments()->count())->toBe(1);

    $this->postJson("/api/v1/session-entries/{$entry['id']}/test-case", ['folder_id' => $this->folder->id])
        ->assertUnprocessable()->assertJsonValidationErrors('entry');

    // test case dihapus: catatan boleh dikonversi lagi
    $case->delete();
    $this->postJson("/api/v1/session-entries/{$entry['id']}/test-case", ['folder_id' => $this->folder->id, 'title' => 'Judul baru'])
        ->assertOk()->assertJsonPath('data.converted_test_case.title', 'Judul baru');

    $this->getJson("/api/v1/sessions/{$session['id']}/summary")->assertJsonCount(1, 'data.test_cases');
    expect($reporter)->not->toBeNull();
});

it('lets the creator or managers delete a session', function () {
    $creator = actingAsUser(addMember($this->project, role: 'reporter'));
    $session = createSession($this->project);

    actingAsUser(addMember($this->project, role: 'developer'));
    $this->deleteJson("/api/v1/sessions/{$session['id']}")->assertForbidden();
    $this->patchJson("/api/v1/sessions/{$session['id']}", ['title' => 'Diganti developer', 'timebox_minutes' => 90])
        ->assertOk()->assertJsonPath('data.title', 'Diganti developer')->assertJsonPath('data.timebox_minutes', 90);

    actingAsUser($creator);
    $this->deleteJson("/api/v1/sessions/{$session['id']}")->assertNoContent();
    $this->getJson("/api/v1/sessions/{$session['id']}")->assertNotFound();

    $other = createSession($this->project);
    actingAsUser($this->project->owner);
    $this->deleteJson("/api/v1/sessions/{$other['id']}")->assertNoContent();
});
