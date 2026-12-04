import { api } from './client';
import type { ApiResource, ApiTag } from '@/types/api';

export async function fetchTags(projectId: number) {
  const res = await api.get<ApiResource<ApiTag[]>>(`projects/${projectId}/tags`);
  return res.data;
}

export async function createTag(projectId: number, name: string) {
  const res = await api.post<ApiResource<ApiTag>>(`projects/${projectId}/tags`, { name });
  return res.data;
}

export async function updateTag(tagId: number, name: string) {
  const res = await api.patch<ApiResource<ApiTag>>(`tags/${tagId}`, { name });
  return res.data;
}

export async function deleteTag(tagId: number) {
  await api.delete<undefined>(`tags/${tagId}`);
}
