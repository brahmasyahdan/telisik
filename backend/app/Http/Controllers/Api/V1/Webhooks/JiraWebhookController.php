<?php

namespace App\Http\Controllers\Api\V1\Webhooks;

use App\Enums\IssueTrackerType;
use App\Http\Controllers\Controller;
use App\Models\IssueTrackerConnection;
use App\Services\IssueTracker\IssueTrackerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @group Integrasi Jira
 */
class JiraWebhookController extends Controller
{
    public function __construct(private readonly IssueTrackerService $trackers) {}

    /**
     * Webhook Jira (tanpa token Sanctum). Diverifikasi dengan secret koneksi: header
     * `X-Hub-Signature: sha256=<HMAC-SHA256 body>` (fitur "Secret" webhook Jira) atau query
     * `?secret=`. Event `jira:issue_updated` memperbarui status issue tertaut dan status bug.
     *
     * @unauthenticated
     *
     * @response {"updated": 1}
     */
    public function __invoke(Request $request, IssueTrackerConnection $connection): JsonResponse
    {
        abort_unless($connection->provider === IssueTrackerType::Jira, 404);
        abort_unless($this->verified($request, $connection), 401);

        if (! $connection->is_enabled) {
            return response()->json(['updated' => 0]);
        }

        $payload = json_decode($request->getContent(), true);

        return response()->json([
            'updated' => is_array($payload) ? $this->trackers->handleWebhook($connection, $payload) : 0,
        ]);
    }

    private function verified(Request $request, IssueTrackerConnection $connection): bool
    {
        $secret = (string) $connection->webhook_secret;
        if ($secret === '') {
            return false;
        }

        $signature = (string) $request->header('X-Hub-Signature', '');
        if ($signature !== '') {
            [$algo, $hash] = array_pad(explode('=', $signature, 2), 2, '');

            return in_array($algo, ['sha256', 'sha1'], true)
                && hash_equals(hash_hmac($algo, $request->getContent(), $secret), $hash);
        }

        return hash_equals($secret, (string) $request->query('secret', ''));
    }
}
