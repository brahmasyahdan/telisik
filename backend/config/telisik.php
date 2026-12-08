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

    /*
    | Batas request API per menit untuk satu user (atau satu IP bila belum login).
    */
    'api_rate_limit' => max(1, (int) env('TELISIK_API_RATE_LIMIT', 120)),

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

    /*
    | Integrasi issue tracker (Jira Cloud). allowed_hosts membatasi base URL yang boleh dipakai
    | (mencegah server diarahkan ke host internal); pola `*.atlassian.net`, pisahkan dengan koma,
    | `*` = semua host https.
    */
    'issue_trackers' => [
        'allowed_hosts' => array_values(array_filter(array_map('trim', explode(',', (string) env('TELISIK_JIRA_ALLOWED_HOSTS', '*.atlassian.net,*.jira.com'))))),
        'timeout' => (int) env('TELISIK_TRACKER_TIMEOUT', 20),
        'poll_minutes' => (int) env('TELISIK_TRACKER_POLL_MINUTES', 10),
    ],
];
