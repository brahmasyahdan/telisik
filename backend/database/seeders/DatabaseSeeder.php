<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Data demo (lihat DemoSeeder). Model event tetap aktif: nomor bug, keanggotaan pemilik,
     * audit log, dan tautan run case dibuat seperti lewat aplikasi.
     */
    public function run(): void
    {
        // Akun demo memakai password yang diketahui umum: jangan pernah dibuat di production.
        if (app()->isProduction()) {
            $this->command?->warn('DemoSeeder dilewati: APP_ENV=production.');

            return;
        }

        $this->call(DemoSeeder::class);
    }
}
