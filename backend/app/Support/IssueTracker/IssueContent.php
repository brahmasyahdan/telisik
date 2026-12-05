<?php

namespace App\Support\IssueTracker;

/**
 * Isi issue/komentar yang dikirim ke tracker, netral terhadap format tujuan.
 * Provider mengubahnya ke format masing-masing (mis. Atlassian Document Format untuk Jira).
 */
final readonly class IssueContent
{
    /**
     * @param  array<string, string>  $fields  label => nilai (teks biasa)
     * @param  array<string, string>  $sections  judul bagian => HTML hasil sanitasi
     * @param  list<string>  $labels
     */
    public function __construct(
        public string $summary,
        public string $intro,
        public string $linkUrl,
        public string $linkText,
        public array $fields = [],
        public array $sections = [],
        public ?string $priority = null,
        public array $labels = [],
    ) {}
}
