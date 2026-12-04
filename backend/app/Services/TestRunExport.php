<?php

namespace App\Services;

use App\Enums\RunCaseStatus;
use App\Models\TestRun;
use App\Models\TestRunCase;
use App\Support\RichText;
use XMLWriter;

/**
 * Export hasil test run ke CSV, JSON, atau JUnit XML.
 */
class TestRunExport
{
    /**
     * @param  resource  $out
     */
    public function write(TestRun $run, string $format, $out): void
    {
        $runCases = $run->runCases()
            ->with(['testCase' => fn ($q) => $q->withTrashed()->with('folder'), 'assignee', 'lastExecutor', 'results'])
            ->orderBy('id')
            ->get();

        match ($format) {
            'json' => $this->json($run, $runCases, $out),
            'junit' => $this->junit($run, $runCases, $out),
            default => $this->csv($runCases, $out),
        };
    }

    /**
     * @param  iterable<TestRunCase>  $runCases
     * @param  resource  $out
     */
    private function csv(iterable $runCases, $out): void
    {
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, [
            'run_case_id', 'external_id', 'title', 'folder', 'priority', 'type', 'status',
            'assignee', 'executed_by', 'executed_at', 'duration_seconds', 'note',
        ], escape: '');

        foreach ($runCases as $runCase) {
            $case = $runCase->testCase;
            $latest = $runCase->results->first();
            fputcsv($out, [
                $runCase->id,
                $case?->external_id,
                $case?->title,
                $case?->folder?->name,
                $case?->priority->value,
                $case?->type->value,
                $runCase->status->value,
                $runCase->assignee?->name,
                $runCase->lastExecutor?->name,
                $runCase->last_executed_at?->toIso8601String(),
                $latest?->duration_seconds,
                RichText::toPlainText($latest?->note),
            ], escape: '');
        }
    }

    /**
     * @param  iterable<TestRunCase>  $runCases
     * @param  resource  $out
     */
    private function json(TestRun $run, iterable $runCases, $out): void
    {
        $rows = [];
        foreach ($runCases as $runCase) {
            $case = $runCase->testCase;
            $rows[] = [
                'run_case_id' => $runCase->id,
                'test_case_id' => $runCase->test_case_id,
                'external_id' => $case?->external_id,
                'title' => $case?->title,
                'folder' => $case?->folder?->name,
                'priority' => $case?->priority->value,
                'status' => $runCase->status->value,
                'assignee' => $runCase->assignee?->name,
                'executed_by' => $runCase->lastExecutor?->name,
                'executed_at' => $runCase->last_executed_at?->toIso8601String(),
                'results' => $runCase->results->map(fn ($r) => [
                    'status' => $r->status->value,
                    'executed_at' => $r->executed_at?->toIso8601String(),
                    'duration_seconds' => $r->duration_seconds,
                    'note' => RichText::toPlainText($r->note),
                ])->all(),
            ];
        }

        fwrite($out, json_encode([
            'run' => [
                'id' => $run->id,
                'name' => $run->name,
                'status' => $run->status->value,
                'started_at' => $run->started_at?->toIso8601String(),
                'completed_at' => $run->completed_at?->toIso8601String(),
            ],
            'cases' => $rows,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    /**
     * JUnit XML: failed → <failure>, blocked → <error>, skipped/untested/retest → <skipped>.
     *
     * @param  iterable<TestRunCase>  $runCases
     * @param  resource  $out
     */
    private function junit(TestRun $run, iterable $runCases, $out): void
    {
        $runCases = collect($runCases);
        $count = fn (RunCaseStatus ...$s) => $runCases->filter(fn ($rc) => in_array($rc->status, $s, true))->count();
        $time = $runCases->sum(fn ($rc) => $rc->results->first()?->duration_seconds ?? 0);

        $xml = new XMLWriter;
        $xml->openMemory();
        $xml->setIndent(true);
        $xml->startDocument('1.0', 'UTF-8');
        $xml->startElement('testsuites');
        $xml->startElement('testsuite');
        $xml->writeAttribute('name', $run->name);
        $xml->writeAttribute('tests', (string) $runCases->count());
        $xml->writeAttribute('failures', (string) $count(RunCaseStatus::Failed));
        $xml->writeAttribute('errors', (string) $count(RunCaseStatus::Blocked));
        $xml->writeAttribute('skipped', (string) $count(RunCaseStatus::Skipped, RunCaseStatus::Untested, RunCaseStatus::Retest));
        $xml->writeAttribute('time', (string) $time);
        if ($run->started_at) {
            $xml->writeAttribute('timestamp', $run->started_at->toIso8601String());
        }

        foreach ($runCases as $runCase) {
            $case = $runCase->testCase;
            $latest = $runCase->results->first();
            $xml->startElement('testcase');
            $xml->writeAttribute('name', trim(($case?->external_id ? $case->external_id.' ' : '').($case?->title ?? '#'.$runCase->test_case_id)));
            $xml->writeAttribute('classname', $case?->folder?->name ?? 'Telisik');
            $xml->writeAttribute('time', (string) ($latest?->duration_seconds ?? 0));
            $message = RichText::toPlainText($latest?->note);

            match ($runCase->status) {
                RunCaseStatus::Failed => $this->element($xml, 'failure', 'failed', $message),
                RunCaseStatus::Blocked => $this->element($xml, 'error', 'blocked', $message),
                RunCaseStatus::Skipped, RunCaseStatus::Untested, RunCaseStatus::Retest => $this->element($xml, 'skipped', $runCase->status->value, $message),
                RunCaseStatus::Passed => null,
            };
            $xml->endElement();
        }

        $xml->endElement();
        $xml->endElement();
        $xml->endDocument();
        fwrite($out, $xml->outputMemory());
    }

    private function element(XMLWriter $xml, string $name, string $type, string $message): void
    {
        $xml->startElement($name);
        $xml->writeAttribute('type', $type);
        if ($message !== '') {
            $xml->writeAttribute('message', mb_substr($message, 0, 500));
            $xml->text($message);
        }
        $xml->endElement();
    }
}
