<?php

namespace App\Services;

use App\Enums\RunCaseStatus;
use App\Enums\TestRunSource;
use App\Models\Project;
use App\Models\Tag;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Models\TestRunResult;
use App\Models\User;
use App\Support\RichText;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TestRunService
{
    /**
     * @param  array<string, mixed>  $data  input tervalidasi (boleh berisi case_ids & tag_ids)
     */
    public function create(Project $project, array $data, ?User $user): TestRun
    {
        return DB::transaction(function () use ($project, $data, $user) {
            $run = new TestRun($this->attributes($data));
            $run->project_id = $project->id;
            $run->source = TestRunSource::Manual;
            $run->created_by = $user?->id;
            $run->save();

            if (isset($data['tag_ids'])) {
                $this->syncTags($run, $data['tag_ids']);
            }
            if (isset($data['case_ids'])) {
                $this->syncCases($run, $data['case_ids']);
            }

            return $run;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(TestRun $run, array $data): TestRun
    {
        return DB::transaction(function () use ($run, $data) {
            $run->update($this->attributes($data));
            if (array_key_exists('tag_ids', $data)) {
                $this->syncTags($run, $data['tag_ids'] ?? []);
            }

            return $run;
        });
    }

    /**
     * Samakan isi run dengan daftar test case: yang baru ditambah (untested),
     * yang tidak ada lagi dihapus beserta riwayatnya.
     *
     * Case yang sudah ada di run boleh dipertahankan walau test case-nya sudah dihapus (soft delete),
     * agar hasilnya tetap tercatat dan run tetap bisa diubah. Case baru harus test case aktif milik
     * project run.
     *
     * @param  list<int>  $caseIds
     * @return array{added: int, removed: int}
     */
    public function syncCases(TestRun $run, array $caseIds): array
    {
        $caseIds = array_values(array_unique(array_map('intval', $caseIds)));

        return DB::transaction(function () use ($run, $caseIds) {
            $existing = $run->runCases()->whereNull('dataset_row_id')->pluck('test_case_id')->map(fn ($id) => (int) $id)->all();
            $toAdd = array_values(array_diff($caseIds, $existing));
            $toRemove = array_values(array_diff($existing, $caseIds));

            $valid = $toAdd === [] ? [] : $run->project->testCases()->whereKey($toAdd)->pluck('id')->all();
            if (count($valid) !== count($toAdd)) {
                throw ValidationException::withMessages(['case_ids' => __('validation.exists', ['attribute' => 'case_ids'])]);
            }

            if ($toRemove !== []) {
                $run->runCases()->whereIn('test_case_id', $toRemove)->delete();
            }
            $now = now();
            $rows = array_map(fn (int $caseId) => [
                'test_run_id' => $run->id,
                'test_case_id' => $caseId,
                'status' => RunCaseStatus::Untested->value,
                'parameters' => '{}',
                'created_at' => $now,
                'updated_at' => $now,
            ], array_values($toAdd));
            foreach (array_chunk($rows, 500) as $chunk) {
                TestRunCase::insert($chunk);
            }
            if ($toAdd !== [] || $toRemove !== []) {
                $run->touch();
            }

            return ['added' => count($toAdd), 'removed' => count($toRemove)];
        });
    }

    /**
     * Catat hasil eksekusi (riwayat) dan perbarui status terakhir run case.
     */
    public function recordResult(
        TestRunCase $runCase,
        RunCaseStatus $status,
        ?User $user,
        ?int $durationSeconds = null,
        ?string $note = null,
    ): TestRunResult {
        return DB::transaction(function () use ($runCase, $status, $user, $durationSeconds, $note) {
            $now = now();
            $result = new TestRunResult([
                'status' => $status,
                'executed_at' => $now,
                'duration_seconds' => $durationSeconds,
                'note' => RichText::sanitize($note),
            ]);
            $result->test_run_case_id = $runCase->id;
            $result->executed_by = $user?->id;
            $result->save();

            $runCase->forceFill([
                'status' => $status,
                'last_executed_by' => $user?->id,
                'last_executed_at' => $now,
            ])->save();

            $run = $runCase->loadMissing('run')->run;
            $run->markStartedIfNew();
            $run->touch();

            return $result;
        });
    }

    /**
     * @param  Collection<int, TestRunCase>  $runCases
     */
    public function bulkResult(Collection $runCases, RunCaseStatus $status, ?User $user, ?string $note = null): int
    {
        return DB::transaction(function () use ($runCases, $status, $user, $note) {
            foreach ($runCases as $runCase) {
                $this->recordResult($runCase, $status, $user, null, $note);
            }

            return $runCases->count();
        });
    }

    /**
     * @param  list<int>  $tagIds
     */
    private function syncTags(TestRun $run, array $tagIds): void
    {
        $tagIds = array_values(array_unique(array_map('intval', $tagIds)));
        $valid = Tag::where('project_id', $run->project_id)->whereKey($tagIds)->pluck('id')->all();
        if (count($valid) !== count($tagIds)) {
            throw ValidationException::withMessages(['tag_ids' => __('validation.exists', ['attribute' => 'tag_ids'])]);
        }
        $run->tags()->sync($valid);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data): array
    {
        $attributes = Arr::only($data, ['name', 'description', 'status', 'due_date']);
        if (array_key_exists('description', $attributes)) {
            $attributes['description'] = RichText::sanitize($attributes['description']);
        }

        return $attributes;
    }
}
