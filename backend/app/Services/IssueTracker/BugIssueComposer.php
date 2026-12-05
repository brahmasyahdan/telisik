<?php

namespace App\Services\IssueTracker;

use App\Enums\ExternalLinkMode;
use App\Models\Bug;
use App\Models\IssueTrackerConnection;
use App\Support\IssueTracker\IssueContent;

/**
 * Menyusun isi issue/komentar tracker dari bug, termasuk tautan balik ke Telisik.
 * Bahasa mengikuti APP_LOCALE.
 */
class BugIssueComposer
{
    public function compose(Bug $bug, IssueTrackerConnection $connection, ExternalLinkMode $mode): IssueContent
    {
        $bug->loadMissing(['folder', 'testCase', 'runCase.run' => fn ($q) => $q->withTrashed()]);
        $locale = $this->locale();
        $t = fn (string $key, array $replace = []) => __('telisik.tracker.'.$key, $replace, $locale);

        $fields = array_filter([
            $t('severity') => $t('severities.'.$bug->severity->value),
            $t('priority') => $t('priorities.'.$bug->priority->value),
            $t('status') => $t('statuses.'.$bug->status->value),
            $t('environment') => $bug->environment,
            $t('module') => $bug->folder?->name,
            $t('test_case') => $bug->testCase?->title,
            $t('test_run') => $bug->runCase?->run?->name,
        ], fn ($v) => filled($v));

        return new IssueContent(
            summary: $bug->title,
            intro: $mode === ExternalLinkMode::Create ? $t('intro_create') : $t('intro_comment', ['title' => $bug->title]),
            linkUrl: $this->bugUrl($bug, $locale),
            linkText: $t('link_text', ['number' => $bug->number]),
            fields: $fields,
            sections: [
                $t('description') => $bug->description,
                $t('steps') => $bug->steps_to_reproduce,
                $t('expected') => $bug->expected_result,
                $t('actual') => $bug->actual_result,
            ],
            priority: $mode === ExternalLinkMode::Create ? $connection->priorityFor($bug->severity) : null,
            labels: $mode === ExternalLinkMode::Create ? ['telisik'] : [],
        );
    }

    public function bugUrl(Bug $bug, ?string $locale = null): string
    {
        return sprintf('%s/%s/projects/%d/bugs/%d', config('telisik.frontend_url'), $locale ?? $this->locale(), $bug->project_id, $bug->id);
    }

    private function locale(): string
    {
        $locale = (string) config('app.locale');

        return in_array($locale, config('telisik.locales'), true) ? $locale : 'id';
    }
}
