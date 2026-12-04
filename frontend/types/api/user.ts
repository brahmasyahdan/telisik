import type { LocaleCodeType } from '@/types/locale';

/** `App\Http\Resources\UserResource` */
export type ApiUser = {
  id: number;
  name: string;
  /** Hanya untuk diri sendiri atau admin */
  email?: string;
  is_admin: boolean;
  /** Hanya untuk diri sendiri atau admin */
  locale?: LocaleCodeType;
  avatar_url: string | null;
  created_at: string | null;
};

/** Respons `POST /auth/login` dan `POST /auth/register` */
export type AuthTokenResponse = {
  token: string;
  token_type: 'Bearer';
  /** ISO 8601, null bila token tidak kedaluwarsa */
  expires_at: string | null;
  user: ApiUser;
};
