<?php

namespace App\Contracts;

use App\Models\Project;

/**
 * Model yang hak aksesnya ditentukan oleh project induknya
 * (dipakai untuk lampiran, komentar, dan otorisasi umum).
 */
interface BelongsToProject
{
    public function owningProject(): Project;
}
