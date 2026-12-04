import { api } from './client';
import type { ApiResource, ApiUser, AuthTokenResponse } from '@/types/api';
import type { LocaleCodeType } from '@/types/locale';

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  locale?: LocaleCodeType;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export async function register(payload: RegisterPayload) {
  const res = await api.post<ApiResource<AuthTokenResponse>>('auth/register', payload, { anonymous: true });
  return res.data;
}

export async function login(payload: LoginPayload) {
  const res = await api.post<ApiResource<AuthTokenResponse>>('auth/login', payload, { anonymous: true });
  return res.data;
}

export async function logout() {
  await api.post<undefined>('auth/logout');
}

export async function fetchMe() {
  const res = await api.get<ApiResource<ApiUser>>('auth/me');
  return res.data;
}
