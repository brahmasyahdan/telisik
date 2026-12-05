<?php

namespace App\Services;

use App\Enums\BugSeverity;
use App\Enums\RunCaseStatus;
use App\Models\Bug;
use App\Models\Project;
use App\Models\TestCase;
use App\Models\TestRunCase;
use App\Models\TestRunResult;
use App\Models\User;
use App\Support\RichText;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BugService
{
    /** Field rich text (HTML dari editor) yang disanitasi sebelum disimpan. */
    private const RICH_TEXT_FIELDS = ['description', 'steps_to_reproduce', 'expected_result', 'actual_result'];

    public function __construct(private readonly AttachmentService $attachments) {}

    /**
     * Buat bug baru dengan nomor urut berikutnya di project.
     *
     * @param  array<string, mixed>  $data  input tervalidasi
     * @param  array<string, int|null>  $links  relasi sumber (test_run_case_id, exploratory_session_entry_id)
     */
    public function create(Project $project, array $data, ?User $reporter, array $links = []): Bug
    {
        $attributes = $this->attributes($project, $data);

        return DB::transaction(function () use ($project, $attributes, $reporter, $links) {
            $bug = new Bug($attributes);
            $bug->project_id = $project->id;
            $bug->reporter_id = $reporter?->id;
            $bug->forceFill(Arr::only($links, ['test_run_case_id', 'exploratory_session_entry_id']));
            $bug->number = Bug::nextNumber($project->id);
            $bug->save();

            return $bug;
        });
    }

    /**
     * @param  array<string, mixed>  $data  input tervalidasi
     */
    public function update(Bug $bug, array $data): Bug
    {
        $bug->update($this->attributes($bug->project, $data));

        return $bug;
    }

    /**
     * Isian awal bug dari run case (dipakai form "Buat bug" sebelum disimpan):
     * judul & langkah dari test case, actual result dari catatan hasil Failed terakhir.
     *
     * @return array<string, mixed>
     */
    public function draftFromRunCase(TestRunCase $runCase): array
    {
        $case = $runCase->testCase;
        $case->loadMissing('steps');
        $result = $this->latestFailedResult($runCase);

        [$steps, $expected] = $this->stepsAndExpected($case);
        $parameters = (array) ($runCase->parameters ?? []);

        return [
            'title' => Str::limit($case->title, 250, ''),
            'description' => $case->description,
            'steps_to_reproduce' => $this->withPreconditions($case, $steps),
            'expected_result' => $expected,
            'actual_result' => $result?->note,
            'severity' => BugSeverity::fromCasePriority($case->priority)->value,
            'priority' => $case->priority->value,
            'environment' => $parameters === [] ? null : Str::limit(
                collect($parameters)->map(fn ($v, $k) => "{$k}={$v}")->implode(', '), 250, ''),
            'folder_id' => $case->trashed() ? null : $case->folder_id,
            'test_case_id' => $case->id,
        ];
    }

    /**
     * Buat bug dari run case. Field yang tidak dikirim diisi dari draftFromRunCase().
     *
     * @param  array<string, mixed>  $data  input tervalidasi (boleh berisi copy_attachments)
     */
    public function createFromRunCase(TestRunCase $runCase, array $data, ?User $reporter): Bug
    {
        $project = $runCase->owningProject();
        $copyAttachments = (bool) ($data['copy_attachments'] ?? true);
        $input = array_merge($this->draftFromRunCase($runCase), Arr::except($data, ['copy_attachments']));

        return DB::transaction(function () use ($project, $input, $reporter, $runCase, $copyAttachments) {
            $bug = $this->create($project, $input, $reporter, ['test_run_case_id' => $runCase->id]);

            if ($copyAttachments) {
                foreach ($runCase->attachments()->get() as $attachment) {
                    $this->attachments->copy($attachment, $bug, $reporter);
                }
            }

            return $bug;
        });
    }

    /**
     * Ubah input tervalidasi menjadi atribut model: sanitasi rich text dan pastikan relasi
     * (assignee, folder, test case) milik project yang sama.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(Project $project, array $data): array
    {
        $attributes = Arr::only($data, (new Bug)->getFillable());

        foreach (self::RICH_TEXT_FIELDS as $field) {
            if (array_key_exists($field, $attributes)) {
                $attributes[$field] = RichText::sanitize($attributes[$field]);
            }
        }
        if (array_key_exists('public_summary', $attributes)) {
            $summary = trim((string) $attributes['public_summary']);
            $attributes['public_summary'] = $summary === '' ? null : $summary;
        }

        if (! empty($attributes['assignee_id'])) {
            $assignee = User::find($attributes['assignee_id']);
            if (! $assignee || $project->roleOf($assignee) === null) {
                $this->invalid('assignee_id');
            }
        }
        if (! empty($attributes['folder_id']) && ! $project->folders()->whereKey($attributes['folder_id'])->exists()) {
            $this->invalid('folder_id');
        }
        if (! empty($attributes['test_case_id']) && ! $project->testCases()->withTrashed()->whereKey($attributes['test_case_id'])->exists()) {
            $this->invalid('test_case_id');
        }

        return $attributes;
    }

    private function latestFailedResult(TestRunCase $runCase): ?TestRunResult
    {
        return $runCase->results()->where('status', RunCaseStatus::Failed)->first()
            ?? $runCase->results()->first();
    }

    /**
     * Langkah test case sebagai daftar bernomor (HTML) beserta expected result-nya.
     *
     * @return array{0: string|null, 1: string|null}
     */
    private function stepsAndExpected(TestCase $case): array
    {
        if ($case->steps->isEmpty()) {
            return [null, $case->expected_result];
        }

        $steps = '<ol>'.$case->steps->map(fn ($s) => '<li>'.$s->action.'</li>')->implode('').'</ol>';
        $expectedItems = $case->steps->filter(fn ($s) => filled($s->expected));
        $expected = $expectedItems->isEmpty()
            ? $case->expected_result
            : '<ol>'.$case->steps->map(fn ($s) => '<li>'.($s->expected ?? '').'</li>')->implode('').'</ol>';

        return [$steps, $expected];
    }

    private function withPreconditions(TestCase $case, ?string $steps): ?string
    {
        $parts = array_filter([$case->preconditions, $steps], fn ($p) => filled($p));

        return $parts === [] ? null : implode('', $parts);
    }

    private function invalid(string $field): never
    {
        throw ValidationException::withMessages([$field => __('validation.exists', ['attribute' => $field])]);
    }
}
