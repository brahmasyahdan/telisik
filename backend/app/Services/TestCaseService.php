<?php

namespace App\Services;

use App\Models\CaseTemplate;
use App\Models\Folder;
use App\Models\Tag;
use App\Models\TestCase;
use App\Models\User;
use App\Support\RichText;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Logika tulis test case: buat, ubah, langkah, tag, duplikasi, pindah.
 */
class TestCaseService
{
    private const RICH_TEXT_FIELDS = ['description', 'preconditions', 'expected_result'];

    public function __construct(
        private readonly CustomFieldValidator $customFields,
        private readonly AttachmentService $attachments,
    ) {}

    /**
     * @param  array<string, mixed>  $data  input tervalidasi (boleh berisi steps & tag_ids)
     */
    public function create(Folder $folder, array $data, ?User $user): TestCase
    {
        return DB::transaction(function () use ($folder, $data, $user) {
            $project = $folder->project;
            $case = new TestCase($this->attributes($data));
            $case->folder_id = $folder->id;
            $case->project_id = $project->id;
            $case->created_by = $case->updated_by = $user?->id;

            if (! array_key_exists('case_template_id', $data)) {
                $case->case_template_id = $project->caseTemplates()->where('is_default', true)->value('id');
            }
            $case->custom_values = $this->customFields->validate($this->templateFor($case), $data['custom_values'] ?? []);
            $case->save();

            if (isset($data['steps'])) {
                $this->syncSteps($case, $data['steps']);
            }
            if (isset($data['tag_ids'])) {
                $this->syncTags($case, $data['tag_ids']);
            }

            return $case;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(TestCase $case, array $data, ?User $user): TestCase
    {
        return DB::transaction(function () use ($case, $data, $user) {
            $case->fill($this->attributes($data));

            if (array_key_exists('folder_id', $data)) {
                $case->folder_id = $data['folder_id'];
            }
            if (array_key_exists('custom_values', $data) || $case->isDirty('case_template_id')) {
                $values = $data['custom_values'] ?? $case->custom_values ?? [];
                $case->custom_values = $this->customFields->validate($this->templateFor($case), $values);
            }
            if ($case->isDirty()) {
                $case->updated_by = $user?->id;
                $case->save();
            }

            if (array_key_exists('steps', $data)) {
                $this->syncSteps($case, $data['steps'] ?? []);
                $case->touch();
            }
            if (array_key_exists('tag_ids', $data)) {
                $this->syncTags($case, $data['tag_ids'] ?? []);
            }

            return $case;
        });
    }

    /**
     * Ganti seluruh langkah (urutan = urutan array).
     *
     * @param  list<array{action: string, expected?: string|null}>  $steps
     */
    public function syncSteps(TestCase $case, array $steps): void
    {
        $case->steps()->delete();
        $rows = [];
        $now = now();
        foreach (array_values($steps) as $i => $step) {
            $rows[] = [
                'test_case_id' => $case->id,
                'position' => $i + 1,
                'action' => RichText::sanitize($step['action'] ?? '') ?? '',
                'expected' => RichText::sanitize($step['expected'] ?? null),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }
        if ($rows !== []) {
            $case->steps()->insert($rows);
        }
        $case->unsetRelation('steps');
    }

    /**
     * @param  list<int>  $tagIds
     */
    public function syncTags(TestCase $case, array $tagIds): void
    {
        $tagIds = array_values(array_unique(array_map('intval', $tagIds)));
        $valid = Tag::where('project_id', $case->project_id)->whereKey($tagIds)->pluck('id')->all();

        if (count($valid) !== count($tagIds)) {
            throw ValidationException::withMessages(['tag_ids' => __('validation.exists', ['attribute' => 'tag_ids'])]);
        }

        $case->tags()->sync($valid);
        $case->unsetRelation('tags');
    }

    /**
     * Salin test case beserta langkah, tag, dan (opsional) lampiran.
     */
    public function duplicate(TestCase $source, ?Folder $target, ?User $user, bool $withAttachments = true, ?string $titleSuffix = null): TestCase
    {
        return DB::transaction(function () use ($source, $target, $user, $withAttachments, $titleSuffix) {
            $copy = $source->replicate(['external_id', 'search_vector', 'created_by', 'updated_by']);
            $copy->folder_id = $target?->id ?? $source->folder_id;
            $copy->title = $titleSuffix === null ? $source->title : mb_substr($source->title.$titleSuffix, 0, 255);
            $copy->created_by = $copy->updated_by = $user?->id;
            $copy->save();

            $now = now();
            $steps = $source->steps()->get(['position', 'action', 'expected'])
                ->map(fn ($s) => [
                    'test_case_id' => $copy->id,
                    'position' => $s->position,
                    'action' => $s->action,
                    'expected' => $s->expected,
                    'created_at' => $now,
                    'updated_at' => $now,
                ])->all();
            if ($steps !== []) {
                $copy->steps()->insert($steps);
            }

            $copy->tags()->sync($source->tags()->pluck('tags.id'));

            if ($withAttachments) {
                foreach ($source->attachments()->get() as $attachment) {
                    $this->attachments->copy($attachment, $copy, $user);
                }
            }

            return $copy;
        });
    }

    /**
     * Template yang berlaku untuk case (harus milik project yang sama).
     */
    private function templateFor(TestCase $case): ?CaseTemplate
    {
        if (! $case->case_template_id) {
            return null;
        }

        return CaseTemplate::where('project_id', $case->project_id)->with('fields')->find($case->case_template_id);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data): array
    {
        $attributes = Arr::only($data, [
            'case_template_id', 'external_id', 'title', 'description', 'preconditions',
            'expected_result', 'content_mode', 'type', 'priority', 'automation_status',
        ]);

        foreach (self::RICH_TEXT_FIELDS as $field) {
            if (array_key_exists($field, $attributes)) {
                $attributes[$field] = RichText::sanitize($attributes[$field]);
            }
        }
        if (array_key_exists('external_id', $attributes)) {
            $attributes['external_id'] = filled($attributes['external_id']) ? trim($attributes['external_id']) : null;
        }

        return $attributes;
    }
}
