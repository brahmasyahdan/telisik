<?php

use App\Models\Folder;
use App\Models\Project;
use App\Models\Tag;
use App\Models\TestCase;
use Illuminate\Http\UploadedFile;

beforeEach(function () {
    $this->project = Project::factory()->create();
    $this->folder = Folder::factory()->create(['project_id' => $this->project->id]);
    actingAsUser($this->project->owner);
});

function csvUpload(string $content): UploadedFile
{
    return UploadedFile::fake()->createWithContent('cases.csv', $content);
}

it('imports cases grouping consecutive rows as steps', function () {
    Tag::factory()->create(['project_id' => $this->project->id, 'name' => 'Smoke']);
    $csv = "\xEF\xBB\xBFexternal_id,title,priority,type,tags,step_action,step_expected\n"
        ."TC-1,Login,high,functional,smoke|auth,Buka login,Form tampil\n"
        .",,,,,Isi kredensial,Masuk dashboard\n"
        ."TC-2,Logout,,,,Klik keluar,\n"
        ."\n"
        .",Tanpa langkah,low,,,,\n";

    $this->postJson("/api/v1/folders/{$this->folder->id}/cases/import", ['file' => csvUpload($csv)])
        ->assertCreated()->assertJson(['imported' => 3]);

    $login = TestCase::where('external_id', 'TC-1')->sole();
    expect($login->priority->value)->toBe('high')
        ->and($login->steps()->pluck('action')->all())->toBe(['<p>Buka login</p>', '<p>Isi kredensial</p>'])
        ->and($login->tags()->pluck('name')->sort()->values()->all())->toBe(['Smoke', 'auth'])
        ->and(Tag::where('project_id', $this->project->id)->count())->toBe(2)
        ->and(TestCase::where('title', 'Tanpa langkah')->sole()->steps()->count())->toBe(0);
});

it('rejects the whole import when any row is invalid', function () {
    TestCase::factory()->inFolder($this->folder)->create(['external_id' => 'TC-1']);
    $csv = "external_id,title,priority\nTC-9,Valid,low\nTC-1,Duplikat,low\nTC-3,Salah,urgent\n";

    $this->postJson("/api/v1/folders/{$this->folder->id}/cases/import", ['file' => csvUpload($csv)])
        ->assertStatus(422)->assertJsonCount(2, 'errors.file');

    expect(TestCase::where('external_id', 'TC-9')->exists())->toBeFalse();
});

it('requires a title column', function () {
    $this->postJson("/api/v1/folders/{$this->folder->id}/cases/import", ['file' => csvUpload("name\nfoo\n")])
        ->assertJsonValidationErrors('file');
});

it('exports cases as csv and json and round-trips through import', function () {
    $case = TestCase::factory()->inFolder($this->folder)->create(['title' => 'Bayar, "cepat"', 'external_id' => 'TC-7']);
    $case->steps()->createMany([['position' => 1, 'action' => '<p>Satu</p>'], ['position' => 2, 'action' => '<p>Dua</p>']]);

    $csv = $this->get("/api/v1/folders/{$this->folder->id}/cases/export")->assertOk()->streamedContent();
    expect(substr_count($csv, "\n"))->toBe(3)->and($csv)->toContain('"Bayar, ""cepat"""');

    $this->getJson("/api/v1/folders/{$this->folder->id}/cases/export?format=json")
        ->assertOk()->assertJsonPath('data.0.title', 'Bayar, "cepat"');

    $other = Folder::factory()->create(['project_id' => Project::factory()->create(['owner_id' => $this->project->owner_id])->id]);
    $this->postJson("/api/v1/folders/{$other->id}/cases/import", ['file' => csvUpload($csv)])
        ->assertCreated()->assertJson(['imported' => 1]);
    expect($other->testCases()->sole()->steps()->count())->toBe(2);
});

it('serves a csv template', function () {
    $this->get('/api/v1/test-cases/csv-template')->assertOk()
        ->assertHeader('Content-Disposition', 'attachment; filename="telisik-test-cases-template.csv"');
});
