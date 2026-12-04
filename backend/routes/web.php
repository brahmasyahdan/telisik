<?php

use Illuminate\Support\Facades\Route;

// Telisik adalah API-only. Root mengarah ke frontend.
Route::get('/', fn () => redirect()->away(config('telisik.frontend_url')));
