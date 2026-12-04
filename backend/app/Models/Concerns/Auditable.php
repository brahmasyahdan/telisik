<?php

namespace App\Models\Concerns;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;

/**
 * Catat perubahan model ke tabel audit_logs (created/updated/deleted/restored).
 *
 * Model dapat mengatur:
 * - $auditExclude: atribut yang tidak dicatat (selain timestamps dan secrets)
 * - auditProjectId(): project terkait untuk filter log per project
 */
trait Auditable
{
    public static function bootAuditable(): void
    {
        static::created(fn (Model $model) => AuditLog::record($model, 'created', null, $model->auditableAttributes($model->getAttributes())));

        static::updated(function (Model $model) {
            $changes = $model->auditableAttributes($model->getChanges());
            if ($changes === []) {
                return;
            }
            $old = array_intersect_key($model->getOriginal(), $changes);
            AuditLog::record($model, 'updated', $model->auditableAttributes($old), $changes);
        });

        static::deleted(function (Model $model) {
            $event = method_exists($model, 'isForceDeleting') && ! $model->isForceDeleting() ? 'deleted' : 'force_deleted';
            AuditLog::record($model, $event, null, null);
        });

        if (method_exists(static::class, 'restored')) {
            static::restored(fn (Model $model) => AuditLog::record($model, 'restored', null, null));
        }
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function auditableAttributes(array $attributes): array
    {
        $exclude = array_merge(
            ['created_at', 'updated_at', 'deleted_at', 'password', 'remember_token'],
            $this->auditExclude ?? [],
            $this->getHidden(),
        );

        return array_diff_key($attributes, array_flip($exclude));
    }

    public function auditProjectId(): ?int
    {
        return $this->getAttribute('project_id');
    }
}
