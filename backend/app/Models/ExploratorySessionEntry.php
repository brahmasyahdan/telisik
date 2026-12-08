<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Enums\SessionEntryType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

/**
 * Catatan bertimestamp dalam sesi (note, observasi, pertanyaan, bug). Bisa diberi lampiran dan
 * dikonversi menjadi bug (bugs.exploratory_session_entry_id) atau test case (converted_test_case_id).
 */
#[Fillable(['type', 'body'])]
#[Hidden(['search_vector'])]
class ExploratorySessionEntry extends Model implements BelongsToProject
{
    use SoftDeletes;

    /** Timestamp bermilidetik (kolom timestamp(3)) untuk polling `?since=`. */
    protected $dateFormat = 'Y-m-d H:i:s.v';

    protected $attributes = [
        'type' => 'note',
        'offset_seconds' => 0,
        'author_id' => null,
        'converted_test_case_id' => null,
    ];

    protected function casts(): array
    {
        return [
            'type' => SessionEntryType::class,
            'offset_seconds' => 'integer',
        ];
    }

    public function owningProject(): Project
    {
        return $this->session->project;
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(ExploratorySession::class, 'exploratory_session_id')->withTrashed();
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id')->withTrashed();
    }

    public function convertedTestCase(): BelongsTo
    {
        return $this->belongsTo(TestCase::class, 'converted_test_case_id')->withTrashed();
    }

    public function bugs(): HasMany
    {
        return $this->hasMany(Bug::class, 'exploratory_session_entry_id');
    }

    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->latest('id');
    }

    /** Baris pertama yang tidak kosong, untuk judul bug/test case hasil konversi. */
    public function suggestedTitle(): string
    {
        $line = collect(preg_split('/\R/', $this->body) ?: [])->map(fn ($l) => trim($l))->first(fn ($l) => $l !== '') ?? '';

        return Str::limit($line, 250, '');
    }

    /** Isi catatan (teks biasa) sebagai HTML aman: paragraf per baris kosong, `<br>` per baris. */
    public function bodyAsHtml(): string
    {
        return collect(preg_split('/\R{2,}/', trim($this->body)) ?: [])
            ->filter(fn ($p) => trim($p) !== '')
            ->map(fn ($p) => '<p>'.implode('<br>', array_map('e', preg_split('/\R/', trim($p)) ?: [])).'</p>')
            ->implode('');
    }

    /** Keterangan asal temuan untuk deskripsi bug/test case hasil konversi. */
    public function contextHtml(): string
    {
        return '<p><em>'.e(__('telisik.sessions.found_in', [
            'session' => $this->session->title,
            'time' => self::formatOffset($this->offset_seconds),
        ])).'</em></p>';
    }

    /** Posisi catatan pada timer sesi: `12:05` atau `1:02:05`. */
    public static function formatOffset(int $seconds): string
    {
        $hours = intdiv($seconds, 3600);
        $minutes = intdiv($seconds % 3600, 60);
        $rest = $seconds % 60;

        return $hours > 0 ? sprintf('%d:%02d:%02d', $hours, $minutes, $rest) : sprintf('%02d:%02d', $minutes, $rest);
    }
}
