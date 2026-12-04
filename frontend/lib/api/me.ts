import { api } from './client';
import type { ApiResource, ApiUser } from '@/types/api';
import type { LocaleCodeType } from '@/types/locale';

export async function updateProfile(payload: { name?: string; locale?: LocaleCodeType }) {
  const res = await api.patch<ApiResource<ApiUser>>('me', payload);
  return res.data;
}

export async function updatePassword(payload: { current_password: string; password: string }) {
  await api.put<undefined>('me/password', payload);
}

export async function uploadAvatar(file: File) {
  const form = new FormData();
  form.append('avatar', file);
  const res = await api.post<ApiResource<ApiUser>>('me/avatar', form);
  return res.data;
}

export async function deleteAvatar() {
  const res = await api.delete<ApiResource<ApiUser>>('me/avatar');
  return res.data;
}
