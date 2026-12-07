<?php

use Illuminate\Foundation\Console\ServeCommand;

/*
 * php/uploads.ini menaikkan batas unggah server dev (`php artisan serve`); php.ini CLI Ubuntu
 * hanya mengizinkan 2 MB sehingga lampiran video gagal.
 */

function iniBytes(string $value): int
{
    $number = (int) $value;

    return match (strtoupper(substr(trim($value), -1))) {
        'G' => $number * 1024 ** 3,
        'M' => $number * 1024 ** 2,
        'K' => $number * 1024,
        default => $number,
    };
}

it('adds the upload ini to PHP_INI_SCAN_DIR for the dev server', function () {
    $directories = explode(PATH_SEPARATOR, (string) getenv('PHP_INI_SCAN_DIR'));

    expect($directories)->toContain(base_path('php'))
        ->and(ServeCommand::$passthroughVariables)->toContain('PHP_INI_SCAN_DIR');
});

it('allows uploads as large as the attachment limit', function () {
    $ini = parse_ini_file(base_path('php/uploads.ini'));
    $maxAttachment = config('telisik.attachments.max_kb') * 1024;

    expect(iniBytes($ini['upload_max_filesize']))->toBeGreaterThanOrEqual($maxAttachment)
        ->and(iniBytes($ini['post_max_size']))->toBeGreaterThanOrEqual($maxAttachment * config('telisik.attachments.max_files'));
});
