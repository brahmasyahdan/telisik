import { api } from './client';
import type { ApiFolder, ApiFolderInput, ApiResource } from '@/types/api';

export async function fetchFolders(projectId: number) {
  const res = await api.get<ApiResource<ApiFolder[]>>(`projects/${projectId}/folders`);
  return res.data;
}

export async function fetchFolder(folderId: number) {
  const res = await api.get<ApiResource<ApiFolder>>(`folders/${folderId}`);
  return res.data;
}

export async function createFolder(projectId: number, payload: ApiFolderInput & { name: string }) {
  const res = await api.post<ApiResource<ApiFolder>>(`projects/${projectId}/folders`, payload);
  return res.data;
}

export async function updateFolder(folderId: number, payload: ApiFolderInput) {
  const res = await api.patch<ApiResource<ApiFolder>>(`folders/${folderId}`, payload);
  return res.data;
}

export async function deleteFolder(folderId: number) {
  await api.delete<undefined>(`folders/${folderId}`);
}

export async function duplicateFolder(folderId: number) {
  const res = await api.post<ApiResource<ApiFolder>>(`folders/${folderId}/duplicate`);
  return res.data;
}
