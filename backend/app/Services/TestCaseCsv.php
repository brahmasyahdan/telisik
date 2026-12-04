<?php

namespace App\Services;

use App\Enums\AutomationStatus;
use App\Enums\ContentMode;
use App\Enums\TestCasePriority;
use App\Enums\TestCaseType;
use App\Models\Folder;
use App\Models\Tag;
use App\Models\TestCase;
use App\Models\User;
use App\Support\RichText;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Import/export test case dalam format CSV.
 *
 * Satu baris = satu langkah. Baris berurutan dengan `title` (dan `external_id`) yang sama
 * digabung menjadi satu test case; kolom selain `step_*` diambil dari baris pertama.
 * Tag dipisah `|`. Teks biasa dibungkus <p> saat import.
 */
class TestCaseCsv
{
    /** @var list<string> */
    public const COLUMNS = [
        'external_id', 'title', 'description', 'preconditions', 'expected_result',
        'priority', 'type', 'automation_status', 'content_mode', 'tags', 'step_action', 'step_expected',
    ];

    private const MAX_ROWS = 5000;

    public function __construct(private readonly TestCaseService $cases) {}

    /**
     * @return int jumlah test case yang dibuat
     *
     * @throws ValidationException bila ada baris tidak valid (tidak ada yang disimpan)
     */
    public function import(Folder $folder, string $path, ?User $user): int
    {
        $groups = $this->parse($path);
        $project = $folder->project;
        $errors = [];

        $existingExternalIds = TestCase::where('project_id', $project->id)
            ->whereNotNull('external_id')->pluck('external_id')->flip();
        $seenExternalIds = [];

        foreach ($groups as $group) {
            $validator = Validator::make($group['data'], [
                'title' => ['required', 'string', 'max:255'],
                'external_id' => ['nullable', 'string', 'max:100'],
                'priority' => ['nullable', Rule::enum(TestCasePriority::class)],
                'type' => ['nullable', Rule::enum(TestCaseType::class)],
                'automation_status' => ['nullable', Rule::enum(AutomationStatus::class)],
                'content_mode' => ['nullable', Rule::enum(ContentMode::class)],
            ]);
            foreach ($validator->errors()->all() as $message) {
                $errors[] = __('telisik.csv_row_error', ['row' => $group['row'], 'message' => $message]);
            }
            $externalId = $group['data']['external_id'];
            if ($externalId !== null) {
                if (isset($existingExternalIds[$externalId]) || isset($seenExternalIds[$externalId])) {
                    $errors[] = __('telisik.csv_row_error', [
                        'row' => $group['row'],
                        'message' => __('validation.unique', ['attribute' => 'external_id']),
                    ]);
                }
                $seenExternalIds[$externalId] = true;
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages(['file' => array_slice($errors, 0, 50)]);
        }

        return DB::transaction(function () use ($groups, $folder, $project, $user) {
            $tagIds = $this->resolveTags($project->id, $groups->pluck('tags')->flatten()->unique()->values());

            foreach ($groups as $group) {
                $data = array_filter($group['data'], fn ($v) => $v !== null);
                foreach (['description', 'preconditions', 'expected_result'] as $field) {
                    if (isset($data[$field])) {
                        $data[$field] = $this->textToHtml($data[$field]);
                    }
                }
                $data['steps'] = $group['steps'];
                $data['tag_ids'] = collect($group['tags'])->map(fn ($name) => $tagIds[mb_strtolower($name)])->all();

                $this->cases->create($folder, $data, $user);
            }

            return $groups->count();
        });
    }

    /**
     * Tulis CSV test case ke stream.
     *
     * @param  iterable<TestCase>  $cases  dengan relasi steps & tags dimuat
     * @param  resource  $out
     */
    public function export(iterable $cases, $out): void
    {
        fwrite($out, "\xEF\xBB\xBF"); // BOM agar Excel membaca UTF-8
        fputcsv($out, self::COLUMNS, escape: '');

        foreach ($cases as $case) {
            $base = [
                $case->external_id,
                $case->title,
                RichText::toPlainText($case->description),
                RichText::toPlainText($case->preconditions),
                RichText::toPlainText($case->expected_result),
                $case->priority->value,
                $case->type->value,
                $case->automation_status->value,
                $case->content_mode->value,
                $case->tags->pluck('name')->implode('|'),
            ];
            $steps = $case->steps->isEmpty() ? [null] : $case->steps->all();

            foreach ($steps as $step) {
                fputcsv($out, array_merge($base, [
                    $step ? RichText::toPlainText($step->action) : '',
                    $step ? RichText::toPlainText($step->expected) : '',
                ]), escape: '');
            }
        }
    }

    /**
     * Isi contoh template CSV.
     */
    public function template(): string
    {
        $out = fopen('php://temp', 'r+');
        $this->export([], $out);
        fputcsv($out, ['TC-001', 'Login dengan kredensial valid', 'Pengguna dapat masuk ke aplikasi', 'Akun sudah terdaftar', '', 'high', 'functional', 'automation_not_required', 'steps', 'auth|smoke', 'Buka halaman login', 'Form login tampil'], escape: '');
        fputcsv($out, ['TC-001', 'Login dengan kredensial valid', '', '', '', '', '', '', '', '', 'Isi email & password lalu klik Masuk', 'Diarahkan ke dashboard'], escape: '');
        rewind($out);

        return (string) stream_get_contents($out);
    }

    /**
     * @return Collection<int, array{row: int, data: array<string, string|null>, tags: list<string>, steps: list<array{action: string, expected: string|null}>}>
     */
    private function parse(string $path): Collection
    {
        $handle = fopen($path, 'r');
        $header = fgetcsv($handle, escape: '');
        if ($header === false) {
            throw ValidationException::withMessages(['file' => __('telisik.csv_empty')]);
        }
        $header = array_map(fn ($h) => strtolower(trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $h))), $header);
        if (! in_array('title', $header, true)) {
            throw ValidationException::withMessages(['file' => __('telisik.csv_header_missing', ['column' => 'title'])]);
        }

        $groups = collect();
        $current = null;
        $rowNumber = 1;

        while (($row = fgetcsv($handle, escape: '')) !== false) {
            $rowNumber++;
            if ($rowNumber > self::MAX_ROWS + 1) {
                break;
            }
            if ($row === [null] || trim(implode('', $row)) === '') {
                continue;
            }
            $values = [];
            foreach (self::COLUMNS as $column) {
                $index = array_search($column, $header, true);
                $value = $index === false ? null : trim((string) ($row[$index] ?? ''));
                $values[$column] = $value === '' ? null : $value;
            }

            $sameCase = $current !== null
                && ($values['title'] === null || $values['title'] === $current['data']['title'])
                && ($values['external_id'] === null || $values['external_id'] === $current['data']['external_id']);

            if (! $sameCase) {
                if ($current !== null) {
                    $groups->push($current);
                }
                $current = [
                    'row' => $rowNumber,
                    'data' => array_intersect_key($values, array_flip([
                        'external_id', 'title', 'description', 'preconditions', 'expected_result',
                        'priority', 'type', 'automation_status', 'content_mode',
                    ])),
                    'tags' => $values['tags'] === null ? [] : array_values(array_unique(array_filter(
                        array_map(fn ($t) => mb_substr(trim($t), 0, 50), explode('|', $values['tags'])),
                        fn ($t) => $t !== '',
                    ))),
                    'steps' => [],
                ];
            }
            if ($values['step_action'] !== null) {
                $current['steps'][] = [
                    'action' => $this->textToHtml($values['step_action']),
                    'expected' => $values['step_expected'] === null ? null : $this->textToHtml($values['step_expected']),
                ];
            }
        }
        fclose($handle);

        if ($current !== null) {
            $groups->push($current);
        }
        if ($groups->isEmpty()) {
            throw ValidationException::withMessages(['file' => __('telisik.csv_empty')]);
        }

        return $groups;
    }

    /**
     * Pastikan tag ada (case-insensitive), buat bila belum ada.
     *
     * @param  Collection<int, string>  $names
     * @return array<string, int> nama huruf kecil => id
     */
    private function resolveTags(int $projectId, Collection $names): array
    {
        $map = [];
        foreach ($names as $name) {
            $key = mb_strtolower($name);
            if (isset($map[$key])) {
                continue;
            }
            $tag = Tag::where('project_id', $projectId)->named($name)->first()
                ?? Tag::forceCreate(['project_id' => $projectId, 'name' => $name]);
            $map[$key] = $tag->id;
        }

        return $map;
    }

    private function textToHtml(string $text): string
    {
        $paragraphs = preg_split("/\R{2,}/", trim($text));

        return implode('', array_map(
            fn ($p) => '<p>'.nl2br(htmlspecialchars($p, ENT_QUOTES | ENT_HTML5, 'UTF-8'), false).'</p>',
            $paragraphs,
        ));
    }
}
