<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['position', 'action', 'expected'])]
class TestCaseStep extends Model
{
    protected $attributes = [
        'expected' => null,
    ];

    public function testCase(): BelongsTo
    {
        return $this->belongsTo(TestCase::class);
    }
}
