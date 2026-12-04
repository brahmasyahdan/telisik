<?php

namespace Database\Factories;

use App\Models\Attachment;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * Gunakan dengan ->for($parent, 'attachable').
 *
 * @extends Factory<Attachment>
 */
class AttachmentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'disk' => 'local',
            'path' => 'attachments/test/'.Str::uuid().'.txt',
            'original_name' => 'file.txt',
            'mime_type' => 'text/plain',
            'size_bytes' => 10,
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (Attachment $attachment) {
            $attachment->project_id ??= $attachment->attachable?->owningProject()->id;
        });
    }
}
