<?php

namespace Database\Seeders;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Enums\ProjectRole;
use App\Enums\ReportChartType;
use App\Enums\ReportMetric;
use App\Enums\RunCaseStatus;
use App\Enums\SessionEntryType;
use App\Enums\SessionStatus;
use App\Models\ExploratorySession;
use App\Models\ExploratorySessionEntry;
use App\Models\Folder;
use App\Models\Project;
use App\Models\SavedReport;
use App\Models\TestCase;
use App\Models\TestRun;
use App\Models\User;
use App\Services\BugService;
use App\Services\ExploratorySessionService;
use App\Services\TestCaseService;
use App\Services\TestRunService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Data demo: satu project lengkap untuk mencoba Telisik.
 *
 * Login: admin@telisik.test / password (Admin + Manager). Anggota lain:
 * developer@telisik.test, reporter@telisik.test (password sama).
 *
 * Riwayat eksekusi dan bug disebar ke beberapa minggu terakhir supaya laporan (M10) berisi tren.
 */
class DemoSeeder extends Seeder
{
    public const PASSWORD = 'password';

    public function __construct(
        private readonly TestCaseService $cases,
        private readonly TestRunService $runs,
        private readonly BugService $bugs,
        private readonly ExploratorySessionService $sessions,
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
        $this->seedSessions($project, $developer, $reporter, $tags->all());
        $this->spreadHistory($sprint, $regression);
        $this->seedReport($project, $admin);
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
            $record($regression, $key, $status, $key === 'search' ? $developer : $reporter, $note, 20 + crc32($key) % 220);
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

    /**
     * Tiga sesi exploratory: selesai (dengan temuan yang sudah dijadikan bug dan test case),
     * sedang dijeda, dan direncanakan.
     *
     * @param  array<string, int>  $tags
     */
    private function seedSessions(Project $project, User $developer, User $reporter, array $tags): void
    {
        $entry = function (ExploratorySession $session, User $author, SessionEntryType $type, int $offset, string $body) {
            $entry = new ExploratorySessionEntry(['type' => $type, 'body' => $body]);
            $entry->exploratory_session_id = $session->id;
            $entry->author_id = $author->id;
            $entry->offset_seconds = $offset;
            $entry->save();

            return $entry;
        };

        // 1) Selesai: 52 menit dari timebox 60 menit, dua tester.
        $checkout = $this->sessions->create($project, [
            'title' => 'Checkout: voucher dan ongkir',
            'charter' => 'Jelajahi checkout dengan voucher diskon dan berbagai alamat pengiriman untuk menemukan salah hitung total belanja.',
            'areas' => 'Keranjang, voucher, ongkos kirim',
            'timebox_minutes' => 60,
            'tester_ids' => [$developer->id],
            'tag_ids' => [$tags['regresi']],
        ], $reporter);
        $startedAt = now()->subDays(2)->setTime(10, 0);
        $checkout->forceFill([
            'status' => SessionStatus::Completed,
            'started_at' => $startedAt,
            'completed_at' => $startedAt->copy()->addMinutes(55),
            'elapsed_seconds' => 52 * 60,
        ])->save();

        $entry($checkout, $reporter, SessionEntryType::Note, 120, 'Mulai dari keranjang berisi 3 produk, satu di antaranya produk promo.');
        $entry($checkout, $reporter, SessionEntryType::Observation, 540, 'Voucher DISKON10 langsung dipotong tanpa menekan tombol Terapkan.');
        $bugEntry = $entry($checkout, $reporter, SessionEntryType::Bug, 1260,
            "Total belanja tidak kembali normal setelah voucher dihapus\nHapus voucher di keranjang: total masih terpotong 10% sampai halaman dimuat ulang.");
        $entry($checkout, $developer, SessionEntryType::Question, 1800, 'Apakah voucher boleh digabung dengan gratis ongkir? Belum ada di spesifikasi.');
        $caseEntry = $entry($checkout, $developer, SessionEntryType::Observation, 2400,
            "Estimasi tiba tidak ikut berubah saat alamat pengiriman diganti\nOngkir sudah dihitung ulang, tetapi estimasi tiba masih memakai alamat lama.");
        $entry($checkout, $reporter, SessionEntryType::Note, 3000, 'Area pembayaran belum sempat dijelajahi; lanjutkan di sesi berikutnya.');

        $this->bugs->createFromSessionEntry($bugEntry, [
            'severity' => BugSeverity::Major->value,
            'assignee_id' => $developer->id,
        ], $reporter);
        $shipping = $project->folders()->where('name', 'Pengiriman')->firstOrFail();
        $this->sessions->convertToTestCase($caseEntry, ['folder_id' => $shipping->id, 'priority' => 'medium'], $developer);

        // 2) Sedang berlangsung tetapi dijeda di menit ke-18.
        $mobile = $this->sessions->create($project, [
            'title' => 'Pembayaran di ponsel layar kecil',
            'charter' => 'Jelajahi alur pembayaran di layar 360px untuk menemukan elemen yang tertutup atau sulit disentuh.',
            'areas' => 'Pembayaran, keyboard virtual',
            'timebox_minutes' => 45,
            'tag_ids' => [$tags['mobile'], $tags['pembayaran']],
        ], $reporter);
        $mobile->forceFill([
            'status' => SessionStatus::InProgress,
            'started_at' => now()->subHour(),
            'elapsed_seconds' => 18 * 60,
        ])->save();
        $entry($mobile, $reporter, SessionEntryType::Note, 60, 'Memakai emulator 360x780, mode gelap.');
        $entry($mobile, $reporter, SessionEntryType::Observation, 600, 'Tombol Bayar tertutup keyboard saat mengisi kode OTP.');
        $entry($mobile, $reporter, SessionEntryType::Question, 900, 'Apakah virtual account perlu bisa disalin dengan satu ketukan?');

        // 3) Direncanakan.
        $this->sessions->create($project, [
            'title' => 'Pencarian produk dengan kata kunci tidak biasa',
            'charter' => 'Jelajahi pencarian katalog dengan salah ketik, emoji, dan kata kunci sangat panjang.',
            'areas' => 'Katalog, pencarian',
            'timebox_minutes' => 30,
        ], $developer);
    }

    /**
     * Sebar waktu eksekusi dan bug ke beberapa minggu terakhir (deterministik): regresi 24–17 hari
     * lalu, sprint 4–1 hari lalu, bug dibuat sejam setelah case gagal, dan bug resolved beberapa
     * hari kemudian.
     */
    private function spreadHistory(TestRun $sprint, TestRun $regression): void
    {
        $today = Carbon::today();
        $spread = function (TestRun $run, int $firstDay, int $days) use ($today) {
            $results = DB::table('test_run_results as r')
                ->join('test_run_cases as rc', 'rc.id', '=', 'r.test_run_case_id')
                ->where('rc.test_run_id', $run->id)
                ->orderBy('r.id')
                ->get(['r.id', 'r.test_run_case_id']);
            $count = max(1, $results->count());
            $times = [];
            foreach ($results as $i => $result) {
                $at = $today->copy()->subDays($firstDay - intdiv($i * $days, $count))->setTime(2 + $i % 6, ($i * 17) % 60);
                $times[] = $at;
                DB::table('test_run_results')->where('id', $result->id)->update(['executed_at' => $at, 'created_at' => $at, 'updated_at' => $at]);
                DB::table('test_run_cases')->where('id', $result->test_run_case_id)->update(['last_executed_at' => $at, 'updated_at' => $at]);
            }
            $first = min($times);
            $last = max($times);
            DB::table('test_runs')->where('id', $run->id)->update([
                'created_at' => $first->copy()->subDay(),
                'started_at' => $first,
                'completed_at' => $run->status->value === 'done' ? $last : null,
                'updated_at' => $last,
            ]);
        };
        $spread($regression, 24, 8);
        $spread($sprint, 4, 4);

        // Bug dari run case: dibuat sejam setelah eksekusi yang gagal.
        $bugs = DB::table('bugs')->whereIn('project_id', [$sprint->project_id])->orderBy('number')->get();
        $manualDays = [14, 10, 7, 3, 2];
        $manualIndex = 0;
        foreach ($bugs as $bug) {
            if ($bug->test_run_case_id) {
                $executedAt = DB::table('test_run_cases')->where('id', $bug->test_run_case_id)->value('last_executed_at');
                $created = Carbon::parse($executedAt)->addHour();
            } elseif ($bug->exploratory_session_entry_id) {
                continue;
            } else {
                $created = $today->copy()->subDays($manualDays[$manualIndex++ % count($manualDays)])->setTime(3, 30);
            }
            $resolvedAfterHours = match ($bug->severity) {
                'critical' => 30,
                'major' => 50,
                'minor' => 72,
                default => 52,
            };
            $resolved = $bug->resolved_at ? $created->copy()->addHours($resolvedAfterHours) : null;
            DB::table('bugs')->where('id', $bug->id)->update([
                'created_at' => $created,
                'resolved_at' => $resolved,
                'closed_at' => $bug->closed_at ? $resolved?->copy()->addDay() : null,
                'updated_at' => $bug->closed_at ? $resolved?->copy()->addDay() : ($resolved ?? $created),
            ]);
        }
    }

    /**
     * Satu report tersimpan yang dibagikan ke anggota project.
     */
    private function seedReport(Project $project, User $admin): void
    {
        $report = new SavedReport([
            'name' => 'Tren eksekusi 30 hari',
            'description' => 'Jumlah eksekusi per hari menurut status, untuk rapat QA mingguan.',
            'metric' => ReportMetric::ExecutionTrend,
            'chart_type' => ReportChartType::Bar,
            'filters' => ['period' => '30d', 'interval' => 'day'],
            'is_shared' => true,
        ]);
        $report->project_id = $project->id;
        $report->owner_id = $admin->id;
        $report->save();
    }
}
