<?php

namespace App\Support\IssueTracker;

/**
 * Issue di tracker eksternal (format netral, tidak terikat Jira).
 */
final readonly class ExternalIssue
{
    public function __construct(
        public string $key,
        public ?string $id = null,
        public ?string $url = null,
        public ?string $summary = null,
        public ?string $status = null,
    ) {}

    /**
     * @return array{key: string, id: ?string, url: ?string, summary: ?string, status: ?string}
     */
    public function toArray(): array
    {
        return [
            'key' => $this->key,
            'id' => $this->id,
            'url' => $this->url,
            'summary' => $this->summary,
            'status' => $this->status,
        ];
    }
}
