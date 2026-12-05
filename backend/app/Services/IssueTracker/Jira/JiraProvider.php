<?php

namespace App\Services\IssueTracker\Jira;

use App\Contracts\IssueTracker\IssueTrackerProvider;
use App\Models\IssueTrackerConnection;
use App\Support\IssueTracker\ExternalIssue;
use App\Support\IssueTracker\IssueContent;
use App\Support\IssueTracker\IssueTrackerException;
use Closure;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Jira Cloud REST API v3 (auth Basic: email + API token).
 */
class JiraProvider implements IssueTrackerProvider
{
    /** Field opsional yang dibuang lalu dicoba ulang bila tidak ada di layar "create issue". */
    private const OPTIONAL_FIELDS = ['priority', 'labels'];

    public function __construct(private readonly IssueTrackerConnection $connection) {}

    public function testConnection(): array
    {
        $me = $this->call(fn (PendingRequest $http) => $http->get('myself'));
        $key = (string) $this->connection->project_key;
        $project = $this->call(fn (PendingRequest $http) => $http->get('project/'.rawurlencode($key)));
        $statuses = $this->call(fn (PendingRequest $http) => $http->get('project/'.rawurlencode($key).'/statuses'));
        $priorities = $this->call(fn (PendingRequest $http) => $http->get('priority/search', ['maxResults' => 100]));

        return [
            'account' => (string) ($me['displayName'] ?? $me['emailAddress'] ?? $me['accountId'] ?? ''),
            'project' => ['key' => (string) ($project['key'] ?? $key), 'name' => (string) ($project['name'] ?? $key)],
            'issue_types' => collect($project['issueTypes'] ?? [])
                ->reject(fn ($t) => (bool) ($t['subtask'] ?? false))
                ->pluck('name')->filter()->unique()->values()->all(),
            'statuses' => collect(is_array($statuses) ? $statuses : [])
                ->flatMap(fn ($type) => $type['statuses'] ?? [])
                ->pluck('name')->filter()->unique()->values()->all(),
            'priorities' => collect($priorities['values'] ?? [])->pluck('name')->filter()->unique()->values()->all(),
        ];
    }

    public function searchIssues(string $query, int $limit = 10): array
    {
        $query = trim($query);
        $json = $this->call(fn (PendingRequest $http) => $http->get('issue/picker', [
            'query' => $query,
            'currentJQL' => 'project = "'.str_replace('"', '', (string) $this->connection->project_key).'"',
            'showSubTasks' => 'true',
        ]));

        $issues = [];
        foreach ($json['sections'] ?? [] as $section) {
            foreach ($section['issues'] ?? [] as $issue) {
                $key = (string) ($issue['key'] ?? '');
                if ($key === '' || isset($issues[$key])) {
                    continue;
                }
                $issues[$key] = new ExternalIssue(
                    key: $key,
                    id: isset($issue['id']) ? (string) $issue['id'] : null,
                    url: $this->connection->browseUrl($key),
                    summary: (string) ($issue['summaryText'] ?? strip_tags((string) ($issue['summary'] ?? ''))),
                );
            }
        }

        return array_slice(array_values($issues), 0, $limit);
    }

    public function createIssue(IssueContent $content): ExternalIssue
    {
        $fields = array_filter([
            'project' => ['key' => $this->connection->project_key],
            'issuetype' => ['name' => $this->connection->issue_type],
            'summary' => Str::limit(str_replace(["\r", "\n"], ' ', $content->summary), 250, '…'),
            'description' => $this->document($content),
            'priority' => $content->priority !== null ? ['name' => $content->priority] : null,
            'labels' => $content->labels !== [] ? $content->labels : null,
        ], fn ($v) => $v !== null);

        $created = $this->call(function (PendingRequest $http) use (&$fields) {
            $response = $http->post('issue', ['fields' => $fields]);
            // Jira menolak field yang tidak ada di layar create (mis. priority) — kirim ulang tanpanya.
            $rejected = array_intersect(self::OPTIONAL_FIELDS, array_keys((array) $response->json('errors', [])));
            if ($response->status() === 400 && $rejected !== []) {
                $fields = Arr::except($fields, $rejected);
                $response = $http->post('issue', ['fields' => $fields]);
            }

            return $response;
        });

        $key = (string) $created['key'];
        $status = null;
        try {
            $status = $this->fetchIssues([$key])[0]->status ?? null;
        } catch (IssueTrackerException) {
            // status akan terisi lewat webhook/polling
        }

        return new ExternalIssue(
            key: $key,
            id: isset($created['id']) ? (string) $created['id'] : null,
            url: $this->connection->browseUrl($key),
            summary: $fields['summary'],
            status: $status,
        );
    }

    public function addComment(string $issueKey, IssueContent $content): string
    {
        $json = $this->call(fn (PendingRequest $http) => $http->post(
            'issue/'.rawurlencode($issueKey).'/comment',
            ['body' => $this->document($content)],
        ));

        return (string) ($json['id'] ?? '');
    }

    public function attachFile(string $issueKey, string $filename, $stream): void
    {
        $this->call(fn (PendingRequest $http) => $http
            ->withHeaders(['X-Atlassian-Token' => 'no-check'])
            ->attach('file', $stream, $filename)
            ->post('issue/'.rawurlencode($issueKey).'/attachments'),
            json: false,
        );
    }

    public function fetchIssues(array $keysOrIds): array
    {
        $issues = [];
        foreach (array_chunk(array_values(array_unique($keysOrIds)), 100) as $chunk) {
            $json = $this->call(fn (PendingRequest $http) => $http->post('issue/bulkfetch', [
                'issueIdsOrKeys' => $chunk,
                'fields' => ['status', 'summary'],
            ]));
            foreach ($json['issues'] ?? [] as $issue) {
                $issues[] = $this->issueFromArray($issue);
            }
        }

        return $issues;
    }

    public function issueFromWebhook(array $payload): ?ExternalIssue
    {
        $issue = $payload['issue'] ?? null;
        if (! is_array($issue) || ! isset($issue['key'])) {
            return null;
        }

        return $this->issueFromArray($issue);
    }

    /**
     * @param  array<string, mixed>  $issue
     */
    private function issueFromArray(array $issue): ExternalIssue
    {
        $key = (string) $issue['key'];

        return new ExternalIssue(
            key: $key,
            id: isset($issue['id']) ? (string) $issue['id'] : null,
            url: $this->connection->browseUrl($key),
            summary: isset($issue['fields']['summary']) ? (string) $issue['fields']['summary'] : null,
            status: isset($issue['fields']['status']['name']) ? (string) $issue['fields']['status']['name'] : null,
        );
    }

    /**
     * Susun dokumen ADF: tautan balik, ringkasan field, lalu bagian-bagian rich text.
     *
     * @return array<string, mixed>
     */
    private function document(IssueContent $content): array
    {
        $blocks = [Adf::paragraph([Adf::text($content->intro.' '), Adf::link($content->linkText, $content->linkUrl)])];

        if ($content->fields !== []) {
            $line = [];
            foreach ($content->fields as $label => $value) {
                if ($line !== []) {
                    $line[] = Adf::hardBreak();
                }
                $line[] = Adf::strong($label.': ');
                $line[] = Adf::text($value);
            }
            $blocks[] = Adf::paragraph($line);
        }

        foreach ($content->sections as $heading => $html) {
            $section = Adf::fromHtml($html);
            if ($section === []) {
                continue;
            }
            $blocks[] = Adf::heading(3, [Adf::text($heading)]);
            array_push($blocks, ...$section);
        }

        return Adf::doc($blocks);
    }

    private function http(): PendingRequest
    {
        return Http::baseUrl(rtrim((string) $this->connection->base_url, '/').'/rest/api/3/')
            ->withBasicAuth((string) $this->connection->email, (string) $this->connection->api_token)
            ->acceptJson()
            ->withUserAgent('Telisik')
            ->connectTimeout(10)
            ->timeout((int) config('telisik.issue_trackers.timeout', 20));
    }

    /**
     * Jalankan request dan terjemahkan kegagalan menjadi IssueTrackerException.
     *
     * @param  Closure(PendingRequest): Response  $request
     * @return array<mixed>
     */
    private function call(Closure $request, bool $json = true): array
    {
        try {
            $response = $request($this->http());
        } catch (ConnectionException $e) {
            throw new IssueTrackerException(__('telisik.tracker.unreachable', ['provider' => 'Jira']), retryable: true, previous: $e);
        }

        if ($response->successful()) {
            return $json ? (array) $response->json() : [];
        }

        throw new IssueTrackerException(
            $this->errorMessage($response),
            retryable: $response->status() === 429 || $response->serverError(),
            status: $response->status(),
        );
    }

    private function errorMessage(Response $response): string
    {
        $prefix = match ($response->status()) {
            401 => __('telisik.tracker.unauthorized'),
            403 => __('telisik.tracker.forbidden'),
            404 => __('telisik.tracker.not_found'),
            429 => __('telisik.tracker.rate_limited'),
            default => 'Jira HTTP '.$response->status(),
        };

        $details = array_merge(
            array_map('strval', (array) $response->json('errorMessages', [])),
            collect((array) $response->json('errors', []))->map(fn ($msg, $field) => "{$field}: {$msg}")->values()->all(),
        );

        return Str::limit($details === [] ? $prefix : $prefix.' — '.implode('; ', $details), 1000);
    }
}
