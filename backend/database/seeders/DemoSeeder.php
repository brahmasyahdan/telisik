<?php

namespace Database\Seeders;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\ProjectRole;
use App\Enums\RunCaseStatus;
use App\Models\Folder;
use App\Models\Project;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\User;
use App\Services\BugService;
use App\Services\TestCaseService;
use App\Services\TestRunService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Data demo: satu project lengkap untuk mencoba Telisik.
 *
 * Login: admin@telisik.test / password (Admin + Manager). Anggota lain:
 * developer@telisik.test, reporter@telisik.test (password sama).
 *
 * Exploratory session dan report tersimpan ditambahkan saat fiturnya dibuat (M9/M10).
 */
class DemoSeeder extends Seeder
{
    public const PASSWORD = 'password';

    public function __construct(
        private readonly TestCaseService $cases,
        private readonly TestRunService $runs,
        private readonly BugService $bugs,
    ) {}

    public function run(): void
    {
        $password = Hash::make(self::PASSWORD);
        $admin = User::create(['name' => 'Admin Demo', 'email' => 'admin@telisik.test', 'password' => $password, 'is_admin' => true, 'locale' => 'id']);
        $developer = User::create(['name' => 'Dina Developer', 'email' => 'developer@telisik.test', 'password' => $password, 'locale' => 'id']);
        $reporter = User::create(['name' => 'Raka Reporter', 'email' => 'reporter@telisik.test', 'password' => $password, 'locale' => 'id']);

        // Pemilik otomatis menjadi Manager (lihat Project::created).
        $project = new Project([
            'name' => 'Toko Daring',
            'description' => 'Contoh project: aplikasi toko daring (web) dengan katalog, keranjang, dan pembayaran.',
            'is_public' => false,
            'public_bugs_enabled' => true,
            'public_bugs_noindex' => true,
        ]);
        $project->owner_id = $admin->id;
        $project->save();
        $project->members()->create(['user_id' => $developer->id, 'role' => ProjectRole::Developer]);
        $project->members()->create(['user_id' => $reporter->id, 'role' => ProjectRole::Reporter]);

        $tags = collect(['smoke', 'regresi', 'mobile', 'pembayaran'])
            ->mapWithKeys(fn ($name) => [$name => $project->tags()->create(['name' => $name])->id]);

        $cases = $this->seedCases($project, $admin, $tags->all());
        [$sprint, $regression] = $this->seedRuns($project, $admin, $developer, $reporter, $cases);
        $this->seedBugs($project, $admin, $developer, $reporter, $sprint, $regression);
    }

    /**
     * Folder bertingkat + 20 test case (2 berparameter).
     *
     * @param  array<string, int>  $tags
     * @return array<string, TestCase>
     */
    private function seedCases(Project $project, User $author, array $tags): array
    {
        $folder = fn (string $name, ?Folder $parent = null, int $position = 0) => $project->folders()->create([
            'name' => $name,
            'parent_id' => $parent?->id,
            'position' => $position,
        ]);

        $auth = $folder('Autentikasi', null, 0);
        $catalog = $folder('Katalog', null, 1);
        $checkout = $folder('Checkout', null, 2);
        $payment = $folder('Pembayaran', $checkout, 0);
        $shipping = $folder('Pengiriman', $checkout, 1);

        $definitions = [
            // [kunci, folder, judul, tipe, prioritas, tag, langkah [aksi, hasil]]
            ['login_ok', $auth, 'Login dengan email dan password benar', 'functional', 'critical', ['smoke'], [
                ['Buka halaman login', 'Form login tampil'],
                ['Isi email & password yang terdaftar lalu klik Masuk', 'Diarahkan ke beranda, nama pengguna tampil'],
            ]],
            ['login_wrong', $auth, 'Login dengan password salah', 'security', 'high', ['regresi'], [
                ['Isi email terdaftar dengan password salah', 'Muncul pesan "Email atau password salah"'],
            ]],
            ['login_lockout', $auth, 'Akun terkunci setelah 5 kali gagal login', 'security', 'high', [], [
                ['Gagal login 5 kali berturut-turut', 'Akun terkunci 15 menit dan email pemberitahuan terkirim'],
            ]],
            ['register', $auth, 'Registrasi akun baru', 'functional', 'high', ['smoke'], [
                ['Isi form registrasi dengan data valid', 'Akun dibuat dan email verifikasi terkirim'],
                ['Klik tautan verifikasi', 'Akun aktif'],
            ]],
            ['reset_pw', $auth, 'Reset password lewat email', 'functional', 'medium', [], [
                ['Klik "Lupa password" dan isi email', 'Email berisi tautan reset terkirim'],
                ['Buka tautan dan isi password baru', 'Bisa login dengan password baru'],
            ]],
            ['logout', $auth, 'Logout dari semua perangkat', 'functional', 'low', [], [
                ['Klik "Keluar dari semua perangkat"', 'Sesi di perangkat lain berakhir'],
            ]],
            ['search', $catalog, 'Cari produk berdasarkan nama', 'functional', 'high', ['smoke'], [
                ['Ketik "sepatu" di kolom pencarian', 'Daftar produk yang mengandung "sepatu" tampil'],
            ]],
            ['filter', $catalog, 'Filter produk berdasarkan harga dan kategori', 'functional', 'medium', [], [
                ['Pilih kategori "Olahraga" dan rentang harga 100rb–500rb', 'Hanya produk sesuai filter yang tampil'],
            ]],
            ['detail', $catalog, 'Halaman detail produk menampilkan stok', 'functional', 'medium', [], [
                ['Buka detail produk', 'Nama, harga, foto, dan stok tampil'],
            ]],
            ['catalog_mobile', $catalog, 'Katalog rapi di layar 360px', 'usability', 'medium', ['mobile'], [
                ['Buka katalog di layar lebar 360px', 'Tidak ada scroll horizontal, kartu produk 2 kolom'],
            ]],
            ['catalog_browser', $catalog, 'Katalog tampil benar di berbagai browser', 'compatibility', 'medium', ['regresi'], [
                ['Buka katalog di browser dari parameter run', 'Tata letak dan gambar tampil benar'],
            ], true],
            ['cart_add', $checkout, 'Tambah produk ke keranjang', 'functional', 'critical', ['smoke'], [
                ['Klik "Tambah ke keranjang" di detail produk', 'Jumlah di ikon keranjang bertambah'],
            ]],
            ['cart_qty', $checkout, 'Ubah jumlah barang di keranjang', 'functional', 'high', [], [
                ['Ubah jumlah menjadi 3', 'Subtotal dihitung ulang'],
            ]],
            ['voucher', $checkout, 'Gunakan voucher diskon', 'functional', 'medium', ['regresi'], [
                ['Masukkan kode voucher "HEMAT10"', 'Diskon 10% diterapkan ke total'],
            ]],
            ['pay_va', $payment, 'Bayar dengan virtual account', 'functional', 'critical', ['pembayaran', 'smoke'], [
                ['Pilih metode virtual account', 'Nomor VA dan batas waktu tampil'],
                ['Simulasikan pembayaran berhasil', 'Status pesanan menjadi "Dibayar"'],
            ]],
            ['pay_card', $payment, 'Bayar dengan kartu kredit (3DS)', 'functional', 'critical', ['pembayaran'], [
                ['Isi data kartu uji dan selesaikan 3DS', 'Pembayaran berhasil dan bukti terkirim ke email'],
            ]],
            ['pay_methods', $payment, 'Pembayaran dengan berbagai metode', 'functional', 'high', ['pembayaran', 'regresi'], [
                ['Bayar pesanan memakai metode dari parameter run', 'Pembayaran berhasil'],
            ], true],
            ['pay_timeout', $payment, 'Pesanan batal otomatis bila tidak dibayar 24 jam', 'functional', 'medium', ['pembayaran'], [
                ['Buat pesanan dan tunggu batas waktu habis', 'Status pesanan "Dibatalkan", stok kembali'],
            ]],
            ['ship_cost', $shipping, 'Ongkos kirim dihitung sesuai alamat', 'functional', 'high', [], [
                ['Pilih alamat di luar Jawa', 'Ongkos kirim sesuai tarif kurir'],
            ]],
            ['ship_track', $shipping, 'Lacak status pengiriman', 'functional', 'low', [], [
                ['Buka pesanan yang sudah dikirim', 'Riwayat pelacakan dari kurir tampil'],
            ]],
        ];

        $result = [];
        foreach ($definitions as $i => [$key, $parent, $title, $type, $priority, $caseTags, $steps]) {
            $isParameterized = $definitions[$i][7] ?? false;
            $case = $this->cases->create($parent, [
                'external_id' => sprintf('TC-%03d', $i + 1),
                'title' => $title,
                'type' => $type,
                'priority' => $priority,
                'preconditions' => $key === 'login_ok' ? '<p>Akun uji <code>pembeli@contoh.test</code> sudah terdaftar.</p>' : null,
                'steps' => array_map(fn ($s) => ['action' => '<p>'.$s[0].'</p>', 'expected' => '<p>'.$s[1].'</p>'], $steps),
                'tag_ids' => array_map(fn ($t) => $tags[$t], $caseTags),
            ], $author);
            if ($isParameterized) {
                $case->forceFill(['is_parameterized' => true])->save();
            }
            $result[$key] = $case;
        }

        return $result;
    }

    /**
     * Dua test run dengan hasil eksekusi.
     *
     * @param  array<string, TestCase>  $cases
     * @return array{0: TestRun, 1: TestRun}
     */
    private function seedRuns(Project $project, User $admin, User $developer, User $reporter, array $cases): array
    {
        $sprint = $this->runs->create($project, [
            'name' => 'Sprint 12 – Checkout',
            'description' => '<p>Pengujian fitur checkout dan pembayaran sebelum rilis 2.4.</p>',
            'status' => 'in_progress',
            'due_date' => now()->addDays(5)->toDateString(),
            'case_ids' => array_map(fn ($k) => $cases[$k]->id, [
                'cart_add', 'cart_qty', 'voucher', 'pay_va', 'pay_card', 'pay_timeout', 'ship_cost', 'ship_track',
            ]),
        ], $admin);

        $regression = $this->runs->create($project, [
            'name' => 'Regresi rilis 2.3',
            'description' => '<p>Regresi penuh sebelum rilis 2.3.</p>',
            'status' => 'done',
            'case_ids' => array_map(fn (TestCase $c) => $c->id, array_values($cases)),
        ], $admin);

        // Case berparameter dijalankan sekali per kombinasi (dataset lengkap hadir di M11).
        $regression->runCases()->where('test_case_id', $cases['catalog_browser']->id)->update(['parameters' => json_encode(['browser' => 'Firefox'])]);
        $regression->runCases()->where('test_case_id', $cases['pay_methods']->id)->update(['parameters' => json_encode(['metode' => 'e-wallet'])]);

        $record = function (TestRun $run, string $key, RunCaseStatus $status, User $by, ?string $note = null, ?int $duration = null) use ($cases) {
            $runCase = $run->runCases()->where('test_case_id', $cases[$key]->id)->firstOrFail();
            $runCase->setRelation('run', $run);
            $this->runs->recordResult($runCase, $status, $by, $duration, $note);
        };

        $record($sprint, 'cart_add', RunCaseStatus::Passed, $reporter, null, 45);
        $record($sprint, 'cart_qty', RunCaseStatus::Passed, $reporter, null, 30);
        $record($sprint, 'voucher', RunCaseStatus::Failed, $reporter, '<p>Diskon tidak diterapkan bila keranjang berisi produk promo.</p>', 120);
        $record($sprint, 'pay_va', RunCaseStatus::Passed, $developer, null, 200);
        $record($sprint, 'pay_card', RunCaseStatus::Failed, $developer, '<p>Halaman 3DS kosong di Safari iOS 17.</p>', 300);
        $record($sprint, 'pay_timeout', RunCaseStatus::Blocked, $developer, '<p>Scheduler staging belum aktif.</p>');
        $sprint->runCases()->where('test_case_id', $cases['ship_cost']->id)->update(['assignee_id' => $reporter->id]);
        $sprint->runCases()->where('test_case_id', $cases['ship_track']->id)->update(['assignee_id' => $reporter->id]);

        foreach ($cases as $key => $case) {
            $status = match ($key) {
                'login_lockout', 'catalog_mobile', 'ship_cost', 'voucher' => RunCaseStatus::Failed,
                'filter' => RunCaseStatus::Retest,
                'ship_track' => RunCaseStatus::Skipped,
                default => RunCaseStatus::Passed,
            };
            $note = match ($key) {
                'login_lockout' => '<p>Akun tidak terkunci setelah 5 kali gagal.</p>',
                'catalog_mobile' => '<p>Ada scroll horizontal di 360px; harga terpotong.</p>',
                'ship_cost' => '<p>Ongkir ke Papua bernilai Rp0.</p>',
                'voucher' => '<p>Diskon tidak diterapkan untuk produk promo.</p>',
                default => null,
            };
            $record($regression, $key, $status, $key === 'search' ? $developer : $reporter, $note, random_int(20, 240));
        }

        return [$sprint, $regression];
    }

    /**
     * 10 bug (5 publik): sebagian dibuat dari run case Failed (isi otomatis), sebagian manual.
     */
    private function seedBugs(Project $project, User $admin, User $developer, User $reporter, TestRun $sprint, TestRun $regression): void
    {
        $fromRun = function (TestRun $run, string $caseTitle, array $data, User $by) {
            $runCase = $run->runCases()->whereHas('testCase', fn ($q) => $q->where('title', $caseTitle))->firstOrFail();

            return $this->bugs->createFromRunCase($runCase, $data, $by);
        };

        $voucher = $fromRun($sprint, 'Gunakan voucher diskon', [
            'title' => 'Voucher tidak berlaku untuk produk promo di keranjang',
            'severity' => BugSeverity::Major->value,
            'assignee_id' => $developer->id,
            'status' => BugStatus::InProgress->value,
            'is_public' => true,
            'public_summary' => 'Voucher diskon belum bisa dipakai bila keranjang berisi produk promo. Sedang diperbaiki.',
        ], $reporter);

        $fromRun($sprint, 'Bayar dengan kartu kredit (3DS)', [
            'title' => 'Halaman 3DS kosong di Safari iOS 17',
            'severity' => BugSeverity::Critical->value,
            'environment' => 'Safari iOS 17.4, staging',
            'assignee_id' => $developer->id,
            'is_public' => true,
            'public_summary' => 'Pembayaran kartu kredit dari Safari di iPhone gagal menampilkan verifikasi 3DS.',
        ], $developer);

        $fromRun($regression, 'Akun terkunci setelah 5 kali gagal login', [
            'severity' => BugSeverity::Critical->value,
            'status' => BugStatus::Resolved->value,
            'assignee_id' => $developer->id,
        ], $reporter);

        $fromRun($regression, 'Katalog rapi di layar 360px', [
            'title' => 'Harga produk terpotong di layar 360px',
            'severity' => BugSeverity::Minor->value,
            'status' => BugStatus::Closed->value,
            'is_public' => true,
            'public_summary' => 'Harga produk terpotong di layar ponsel kecil. Sudah diperbaiki di rilis 2.3.1.',
        ], $reporter);

        $fromRun($regression, 'Ongkos kirim dihitung sesuai alamat', [
            'title' => 'Ongkos kirim ke Papua bernilai Rp0',
            'severity' => BugSeverity::Major->value,
            'status' => BugStatus::Reopened->value,
            'assignee_id' => $developer->id,
        ], $reporter);

        // Bug yang sama juga membuat case gagal di run lain: ditautkan, bukan dibuat ulang.
        $regressionVoucher = $regression->runCases()->whereHas('testCase', fn ($q) => $q->where('title', 'Gunakan voucher diskon'))->firstOrFail();
        $this->bugs->link($voucher, $regressionVoucher, $reporter);

        $manual = [
            ['Teks tombol "Bayar" terpotong dalam bahasa Inggris', BugSeverity::Trivial, BugStatus::Open, true,
                'Teks tombol pembayaran terpotong saat aplikasi memakai bahasa Inggris.', null],
            ['Email konfirmasi pesanan terkirim dua kali', BugSeverity::Minor, BugStatus::Open, true,
                'Sebagian pelanggan menerima email konfirmasi pesanan dua kali.', $developer],
            ['Gambar produk lambat dimuat di jaringan 3G', BugSeverity::Minor, BugStatus::Open, false, null, null],
            ['Riwayat pesanan tidak urut berdasarkan tanggal', BugSeverity::Trivial, BugStatus::Resolved, false, null, $developer],
            ['Sesi tidak berakhir setelah password diganti', BugSeverity::Critical, BugStatus::Open, false, null, $developer],
        ];
        foreach ($manual as [$title, $severity, $status, $isPublic, $summary, $assignee]) {
            $this->bugs->create($project, [
                'title' => $title,
                'description' => '<p>'.$title.'.</p>',
                'severity' => $severity->value,
                'status' => $status->value,
                'is_public' => $isPublic,
                'public_summary' => $summary,
                'assignee_id' => $assignee?->id,
            ], $admin);
        }
    }
}
