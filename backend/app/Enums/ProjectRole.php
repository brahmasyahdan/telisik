<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/**
 * Peran anggota project. Urutan hak: Manager > Developer > Reporter.
 * Pemilik project selalu tercatat sebagai Manager.
 */
enum ProjectRole: string
{
    use HasValues;

    case Manager = 'manager';
    case Developer = 'developer';
    case Reporter = 'reporter';

    public function rank(): int
    {
        return match ($this) {
            self::Manager => 3,
            self::Developer => 2,
            self::Reporter => 1,
        };
    }

    public function atLeast(self $minimum): bool
    {
        return $this->rank() >= $minimum->rank();
    }
}
