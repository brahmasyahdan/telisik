<?php

namespace App\Services;

use App\Contracts\BelongsToProject;
use App\Models\Attachment;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Simpan lampiran secara privat lewat Laravel Filesystem (local atau S3-compatible).
 * File diakses hanya melalui signed URL (`Attachment::signedUrl()`).
 */
class AttachmentService
{
    /**
     * Ekstensi yang diizinkan untuk lampiran.
     *
     * @var list<string>
     */
    public const ALLOWED_EXTENSIONS = [
        'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg',
        'pdf', 'txt', 'log', 'csv', 'json', 'xml', 'md', 'har',
        'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods',
        'zip', 'gz', 'tar', '7z',
        'mp4', 'webm', 'mov',
    ];

    public function store(Model&BelongsToProject $parent, UploadedFile $file, ?User $user, ?string $title = null): Attachment
    {
        $disk = config('telisik.attachments.disk');
        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'bin');
        $directory = sprintf('attachments/%s/%d', $parent->getMorphClass(), $parent->getKey());
        $path = $file->storeAs($directory, Str::uuid().'.'.$extension, ['disk' => $disk, 'visibility' => 'private']);

        $attachment = new Attachment([
            'disk' => $disk,
            'path' => $path,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'title' => $title,
        ]);
        $attachment->attachable()->associate($parent);
        $attachment->project_id = $parent->owningProject()->id;
        $attachment->uploaded_by = $user?->id;
        $attachment->save();

        return $attachment;
    }

    /**
     * Salin lampiran ke parent lain (mis. saat duplikasi test case atau membuat bug dari hasil run).
     */
    public function copy(Attachment $source, Model&BelongsToProject $target, ?User $user): Attachment
    {
        $extension = pathinfo($source->path, PATHINFO_EXTENSION);
        $newPath = sprintf('attachments/%s/%d/%s.%s', $target->getMorphClass(), $target->getKey(), Str::uuid(), $extension);
        Storage::disk($source->disk)->copy($source->path, $newPath);

        $copy = $source->replicate(['attachable_type', 'attachable_id', 'path', 'uploaded_by']);
        $copy->path = $newPath;
        $copy->attachable()->associate($target);
        $copy->project_id = $target->owningProject()->id;
        $copy->uploaded_by = $user?->id;
        $copy->save();

        return $copy;
    }

    /**
     * Hapus lampiran (soft delete record; file dihapus permanen).
     */
    public function delete(Attachment $attachment): void
    {
        Storage::disk($attachment->disk)->delete($attachment->path);
        $attachment->delete();
    }

    /**
     * @return array<int, string>
     */
    public static function fileRules(): array
    {
        return [
            'file',
            'max:'.config('telisik.attachments.max_kb'),
            'extensions:'.implode(',', self::ALLOWED_EXTENSIONS),
        ];
    }
}
