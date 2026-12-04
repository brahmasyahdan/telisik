<?php

namespace App\Enums\Concerns;

trait HasValues
{
    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * Ekspresi CHECK constraint PostgreSQL: "col IN ('a','b')".
     */
    public static function checkConstraint(string $column): string
    {
        $values = implode(',', array_map(fn ($v) => "'{$v}'", self::values()));

        return "{$column} IN ({$values})";
    }
}
