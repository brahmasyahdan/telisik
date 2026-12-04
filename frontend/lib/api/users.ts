import { api } from './client';
import type { ApiResource, ApiUser, Paginated } from '@/types/api';

export async function fetchUser(userId: number) {
  const res = await api.get<ApiResource<ApiUser>>(`users/${userId}`);
  return res.data;
}

export async function fetchAdminUsers(params: { q?: string; page?: number; per_page?: number } = {}) {
  return api.get<Paginated<ApiUser>>('admin/users', params);
}

export async function updateAdminUser(userId: number, payload: { name?: string; is_admin?: boolean }) {
  const res = await api.patch<ApiResource<ApiUser>>(`admin/users/${userId}`, payload);
  return res.data;
}

export async function resetUserPassword(userId: number, password: string) {
  await api.post<undefined>(`admin/users/${userId}/reset-password`, { password });
}
