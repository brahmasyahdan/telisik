<?php

return [
    /*
    | URL frontend Next.js. Dipakai untuk CORS dan link balik (mis. dari Jira).
    */
    'frontend_url' => rtrim(env('FRONTEND_URL', 'http://localhost:3000'), '/'),

    /*
    | Registrasi mandiri. User pertama yang mendaftar otomatis menjadi Admin
    | walaupun registrasi dimatikan (agar instance baru bisa di-bootstrap).
    */
    'allow_registration' => (bool) env('TELISIK_ALLOW_REGISTRATION', true),

    'locales' => ['id', 'en'],

    'attachments' => [
        'disk' => env('ATTACHMENTS_DISK', env('FILESYSTEM_DISK', 'local')),
        'max_kb' => (int) env('ATTACHMENTS_MAX_KB', 51200),
        'max_files' => 10,
        'signed_url_ttl_minutes' => 30,
    ],

    'avatars' => [
        'max_kb' => 5120,
    ],
];
