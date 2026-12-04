<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * Paksa tampilkan field privat (email, locale), mis. pada respons login/register
     * ketika request belum terautentikasi.
     */
    protected bool $asSelf = false;

    public static function self(User $user): static
    {
        $resource = new static($user);
        $resource->asSelf = true;

        return $resource;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $canSeePrivate = $this->asSelf || ($viewer && ($viewer->is($this->resource) || $viewer->isAdmin()));

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->when($canSeePrivate, $this->email),
            'is_admin' => $this->is_admin,
            'locale' => $this->when($canSeePrivate, $this->locale),
            'avatar_url' => $this->avatarUrl(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
