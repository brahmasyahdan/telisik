<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Cache respons halaman bug publik per project. Setiap perubahan bug/project menaikkan versi
 * sehingga semua entri lama otomatis tidak terpakai (tanpa perlu cache tags).
 */
class PublicBugCache
{
    public const TTL_SECONDS = 300;

    /**
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public static function remember(int $projectId, string $key, Closure $callback): mixed
    {
        $version = (int) Cache::get(self::versionKey($projectId), 1);

        return Cache::remember("public-bugs:{$projectId}:v{$version}:".sha1($key), self::TTL_SECONDS, $callback);
    }

    public static function bump(int $projectId): void
    {
        $key = self::versionKey($projectId);
        Cache::forever($key, (int) Cache::get($key, 1) + 1);
    }

    private static function versionKey(int $projectId): string
    {
        return "public-bugs:{$projectId}:version";
    }
}
