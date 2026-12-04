<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Tentukan bahasa respons (pesan validasi/error) dari preferensi user
 * atau header Accept-Language.
 */
class SetRequestLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $supported = config('telisik.locales');
        $locale = $request->user('sanctum')?->locale;

        if (! in_array($locale, $supported, true)) {
            $locale = $request->getPreferredLanguage($supported) ?? config('app.locale');
        }

        app()->setLocale($locale);

        return $next($request);
    }
}
