import { api } from './client';
import type { ApiComment, ApiResource } from '@/types/api';

/**
 * Jenis parent komentar → segmen URL.
 * `run-cases` aktif mulai M4 (eksekusi test run), `bugs` mulai M5.
 */
export type CommentableType = 'cases' | 'run-cases' | 'bugs';

export async function fetchComments(type: CommentableType, parentId: number) {
  const res = await api.get<ApiResource<ApiComment[]>>(`${type}/${parentId}/comments`);
  return res.data;
}

export async function createComment(type: CommentableType, parentId: number, body: string) {
  const res = await api.post<ApiResource<ApiComment>>(`${type}/${parentId}/comments`, { body });
  return res.data;
}

export async function updateComment(commentId: number, body: string) {
  const res = await api.patch<ApiResource<ApiComment>>(`comments/${commentId}`, { body });
  return res.data;
}

export async function deleteComment(commentId: number) {
  await api.delete<undefined>(`comments/${commentId}`);
}
