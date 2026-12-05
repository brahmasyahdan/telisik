<?php

namespace App\Support\IssueTracker;

use RuntimeException;
use Throwable;

/**
 * Kegagalan memanggil tracker eksternal. `retryable` = layak dicoba ulang otomatis
 * (gangguan jaringan, rate limit, 5xx); selain itu perlu perbaikan konfigurasi/data.
 */
class IssueTrackerException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly bool $retryable = false,
        public readonly ?int $status = null,
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, 0, $previous);
    }
}
