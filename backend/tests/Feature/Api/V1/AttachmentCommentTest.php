<?php

use App\Models\Attachment;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    config(['telisik.attachments.disk' => 'local']);
    $this->project = Project::factory()->create();
    $this->case = TestCase::factory()->inFolder(Folder::factory()->create(['project_id' => $this->project->id]))->create();
});

it('uploads attachments privately and serves them via signed urls', function () {
    actingAsUser($this->project->owner);

    $response = $this->postJson("/api/v1/cases/{$this->case->id}/attachments", [
        'files' => [UploadedFile::fake()->image('layar.png'), UploadedFile::fake()->create('log.txt', 3, 'text/plain')],
    ])->assertCreated()->assertJsonCount(2, 'data');

    $attachment = Attachment::where('original_name', 'layar.png')->sole();
    Storage::disk('local')->assertExists($attachment->path);
    expect($response->json('data.0.is_image'))->toBeTrue()
        ->and($response->json('data.0.preview_url'))->toContain('inline=1');

    $url = $response->json('data.0.url');
    $this->get($url)->assertOk()->assertDownload('layar.png');
    $this->get(route('v1.files.show', ['attachment' => $attachment->id]))->assertForbidden();

    $this->getJson("/api/v1/cases/{$this->case->id}")->assertJsonCount(2, 'data.attachments');
    $this->getJson("/api/v1/attachments/{$attachment->id}/url")->assertOk()->assertJsonStructure(['url', 'expires_in']);

    $this->deleteJson("/api/v1/attachments/{$attachment->id}")->assertNoContent();
    Storage::disk('local')->assertMissing($attachment->path);
});

it('rejects disallowed file types and non-developers', function () {
    actingAsUser($this->project->owner);
    $this->postJson("/api/v1/cases/{$this->case->id}/attachments", [
        'files' => [UploadedFile::fake()->create('virus.exe', 10)],
    ])->assertJsonValidationErrors('files.0');

    actingAsUser(addMember($this->project, role: 'reporter'));
    $this->postJson("/api/v1/cases/{$this->case->id}/attachments", [
        'files' => [UploadedFile::fake()->image('a.png')],
    ])->assertForbidden();

    actingAsUser();
    $attachment = Attachment::factory()->for($this->case, 'attachable')->create();
    $this->getJson("/api/v1/attachments/{$attachment->id}/url")->assertForbidden();
});

it('lets reporters comment and only authors edit their comments', function () {
    $reporter = addMember($this->project, role: 'reporter');
    actingAsUser($reporter);

    $comment = $this->postJson("/api/v1/cases/{$this->case->id}/comments", ['body' => '<p>Gagal di Safari<script>x</script></p>'])
        ->assertCreated()
        ->assertJsonPath('data.body', '<p>Gagal di Safari</p>')
        ->assertJsonPath('data.can_edit', true)
        ->json('data');

    $this->getJson("/api/v1/cases/{$this->case->id}/comments")->assertOk()->assertJsonCount(1, 'data');
    $this->patchJson("/api/v1/comments/{$comment['id']}", ['body' => 'Sudah diperbaiki'])->assertOk();

    actingAsUser(addMember($this->project, role: 'manager'));
    $this->patchJson("/api/v1/comments/{$comment['id']}", ['body' => 'x'])->assertForbidden();

    actingAsAdmin();
    $this->deleteJson("/api/v1/comments/{$comment['id']}")->assertNoContent();
});
