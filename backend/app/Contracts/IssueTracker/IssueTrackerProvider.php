<?php

namespace App\Contracts\IssueTracker;

use App\Support\IssueTracker\ExternalIssue;
use App\Support\IssueTracker\IssueContent;
use App\Support\IssueTracker\IssueTrackerException;

/**
 * Adapter issue tracker eksternal. Implementasi: `JiraProvider`. Tracker lain (GitHub Issues,
 * Azure DevOps) cukup menambah implementasi baru dan mendaftarkannya di `IssueTrackerManager`.
 *
 * Semua method melempar IssueTrackerException bila tracker menolak atau tidak dapat dihubungi.
 */
interface IssueTrackerProvider
{
    /**
     * Cek kredensial & project, kembalikan info untuk membantu pengisian pengaturan.
     *
     * @return array{account: string, project: array{key: string, name: string}, issue_types: list<string>, statuses: list<string>, priorities: list<string>}
     *
     * @throws IssueTrackerException
     */
    public function testConnection(): array;

    /**
     * Cari issue untuk autocomplete (berdasarkan key atau teks).
     *
     * @return list<ExternalIssue>
     *
     * @throws IssueTrackerException
     */
    public function searchIssues(string $query, int $limit = 10): array;

    /**
     * @throws IssueTrackerException
     */
    public function createIssue(IssueContent $content): ExternalIssue;

    /**
     * Tambah komentar ke issue yang ada. Mengembalikan ID komentar.
     *
     * @throws IssueTrackerException
     */
    public function addComment(string $issueKey, IssueContent $content): string;

    /**
     * @param  resource  $stream
     *
     * @throws IssueTrackerException
     */
    public function attachFile(string $issueKey, string $filename, $stream): void;

    /**
     * Ambil issue berdasarkan key/ID. Issue yang tidak ditemukan tidak disertakan.
     *
     * @param  list<string>  $keysOrIds
     * @return list<ExternalIssue>
     *
     * @throws IssueTrackerException
     */
    public function fetchIssues(array $keysOrIds): array;

    /**
     * Baca issue dari payload webhook; null bila payload tidak relevan.
     *
     * @param  array<string, mixed>  $payload
     */
    public function issueFromWebhook(array $payload): ?ExternalIssue;
}
