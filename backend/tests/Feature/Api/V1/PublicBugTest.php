<?php

use App\Models\Bug;
use App\Models\Project;
use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;

beforeEach(function () {
    $this->project = Project::factory()->create(['name' => 'Aplikasi Kasir', 'public_bugs_enabled' => true]);
    $this->base = "/api/v1/public/projects/{$this->project->slug}";
});

it('lists only public bugs with safe fields and no authentication', function () {
    $assignee = User::factory()->create(['email' => 'dev@rahasia.test']);
    $public = Bug::factory()->public()->create([
        'project_id' => $this->project->id,
        'title' => 'Struk tidak tercetak',
        'description' => '<p>Detail internal: password db = abc</p>',
        'public_summary' => 'Struk gagal dicetak pada printer tertentu.',
        'severity' => 'critical',
        'environment' => 'Android 14',
        'assignee_id' => $assignee->id,
    ]);
    Bug::factory()->create(['project_id' => $this->project->id, 'title' => 'Bug internal']);
    Bug::factory()->public()->create(['title' => 'Bug project lain']);

    $response = $this->getJson("{$this->base}/bugs")->assertOk()
        ->assertHeader('X-Robots-Tag', 'noindex')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.number', $public->number)
        ->assertJsonPath('data.0.title', 'Struk tidak tercetak')
        ->assertJsonPath('data.0.severity', 'critical')
        ->assertJsonPath('meta.total', 1);

    expect(array_keys($response->json('data.0')))->toBe([
        'number', 'title', 'public_summary', 'severity', 'status', 'environment', 'created_at', 'updated_at', 'resolved_at',
    ]);
    $raw = $response->getContent();
    expect($raw)->not->toContain('password db')->not->toContain('dev@rahasia.test')->not->toContain('"id"');

    $this->getJson("{$this->base}/bugs/{$public->number}")->assertOk()
        ->assertJsonPath('data.public_summary', 'Struk gagal dicetak pada printer tertentu.')
        ->assertJsonMissingPath('data.description')
        ->assertJsonMissingPath('data.assignee');
    $internal = Bug::where('title', 'Bug internal')->first();
    $this->getJson("{$this->base}/bugs/{$internal->number}")->assertNotFound();
    $this->getJson("{$this->base}/bugs/abc")->assertNotFound();
});

it('hides the page when the project toggle is off or the project is deleted', function () {
    Bug::factory()->public()->create(['project_id' => $this->project->id]);

    $this->getJson($this->base)->assertOk()->assertJsonPath('data.name', 'Aplikasi Kasir');

    $this->project->update(['public_bugs_enabled' => false]);
    $this->getJson($this->base)->assertNotFound();
    $this->getJson("{$this->base}/bugs")->assertNotFound();

    $this->project->update(['public_bugs_enabled' => true]);
    $this->project->delete();
    $this->getJson("{$this->base}/bugs")->assertNotFound();
    $this->getJson('/api/v1/public/projects/tidak-ada/bugs')->assertNotFound();
});

it('searches, filters, sorts and paginates public bugs', function () {
    $make = fn (array $attrs) => Bug::factory()->public()->create(['project_id' => $this->project->id] + $attrs);
    $a = $make(['title' => 'Login lambat', 'severity' => 'minor', 'status' => 'open']);
    $b = $make(['title' => 'Checkout error', 'severity' => 'critical', 'status' => 'in_progress', 'public_summary' => 'Pembayaran QRIS gagal']);
    $c = $make(['title' => 'Typo', 'severity' => 'trivial', 'status' => 'resolved', 'description' => '<p>qris internal</p>']);

    // ringkasan publik ikut dicari, deskripsi internal tidak
    $this->getJson("{$this->base}/bugs?q=qris")->assertJsonCount(1, 'data')->assertJsonPath('data.0.number', $b->number);
    $this->getJson("{$this->base}/bugs?q=%23{$c->number}")->assertJsonPath('data.0.title', 'Typo');
    $this->getJson("{$this->base}/bugs?status[]=active")->assertJsonCount(2, 'data');
    $this->getJson("{$this->base}/bugs?status[]=resolved&severity[]=trivial")->assertJsonCount(1, 'data');
    $this->getJson("{$this->base}/bugs?sort=severity")->assertJsonPath('data.*.number', [$b->number, $a->number, $c->number]);
    $this->getJson("{$this->base}/bugs?sort=number")->assertJsonPath('data.*.number', [$a->number, $b->number, $c->number]);
    $this->getJson("{$this->base}/bugs?per_page=2&page=2")->assertJsonCount(1, 'data')->assertJsonPath('meta.last_page', 2);
    $this->getJson("{$this->base}/bugs?sort=reporter_id")->assertJsonValidationErrors('sort');
    $this->getJson("{$this->base}/bugs?status[]=deleted")->assertJsonValidationErrors('status.0');

    $this->getJson($this->base)->assertOk()
        ->assertJsonPath('data.noindex', true)
        ->assertJsonPath('data.stats.total', 3)
        ->assertJsonPath('data.stats.active', 2)
        ->assertJsonPath('data.stats.by_status.resolved', 1)
        ->assertJsonPath('data.stats.active_by_severity.critical', 1);
});

it('serves cached responses that refresh when bugs change', function () {
    $bug = Bug::factory()->public()->create(['project_id' => $this->project->id, 'title' => 'Versi lama']);
    $this->getJson("{$this->base}/bugs")->assertJsonPath('data.0.title', 'Versi lama');

    // perubahan langsung di database (tanpa event) tidak terlihat: respons berasal dari cache
    DB::table('bugs')->where('id', $bug->id)->update(['title' => 'Diam-diam']);
    $this->getJson("{$this->base}/bugs")->assertJsonPath('data.0.title', 'Versi lama');

    // perubahan lewat model menaikkan versi cache
    $bug->update(['title' => 'Versi baru']);
    $this->getJson("{$this->base}/bugs")->assertJsonPath('data.0.title', 'Versi baru');

    $bug->update(['is_public' => false]);
    $this->getJson("{$this->base}/bugs")->assertJsonCount(0, 'data');
    $this->getJson("{$this->base}/bugs/{$bug->number}")->assertNotFound();
});

it('rate limits anonymous visitors', function () {
    RateLimiter::clear('public');
    for ($i = 0; $i < 60; $i++) {
        $this->getJson($this->base)->assertOk();
    }
    $this->getJson($this->base)->assertTooManyRequests();
});
