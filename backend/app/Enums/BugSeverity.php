<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

enum BugSeverity: string
{
    use HasValues;

    case Critical = 'critical';
    case Major = 'major';
    case Minor = 'minor';
    case Trivial = 'trivial';

    /**
     * Severity bawaan untuk bug yang dibuat dari test case dengan prioritas tertentu.
     */
    public static function fromCasePriority(TestCasePriority $priority): self
    {
        return match ($priority) {
            TestCasePriority::Critical => self::Critical,
            TestCasePriority::High, TestCasePriority::Medium => self::Major,
            TestCasePriority::Low => self::Minor,
        };
    }
}
