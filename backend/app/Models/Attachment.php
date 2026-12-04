<?php

namespace App\Models;

use App\Contracts\BelongsToProject;
use App\Models\Concerns\Auditable;
use Database\Factories\AttachmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\URL;

#[Fillable(['disk', 'path', 'original_name', 'mime_type', 'size_bytes', 'title'])]
class Attachment extends Model implements BelongsToProject
{
    /** @use HasFactory<AttachmentFactory> */
    use Auditable, HasFactory, SoftDeletes;

    protected $attributes = [
        'title' => null,
    ];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
        ];
    }

    public function owningProject(): Project
    {
        return $this->project;
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function attachable(): MorphTo
    {
        return $this->morphTo();
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by')->withTrashed();
    }

    public function isImage(): bool
    {
        return str_starts_with((string) $this->mime_type, 'image/');
    }

    /**
     * URL bertanda tangan yang kedaluwarsa untuk mengunduh/menampilkan file privat.
     */
    public function signedUrl(bool $inline = false, ?int $ttlMinutes = null): string
    {
        $ttl = $ttlMinutes ?? (int) config('telisik.attachments.signed_url_ttl_minutes', 30);

        return URL::temporarySignedRoute(
            'v1.files.show',
            now()->addMinutes($ttl),
            array_filter(['attachment' => $this->id, 'inline' => $inline ? 1 : null]),
        );
    }
}
