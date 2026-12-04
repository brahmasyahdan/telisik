import { api } from './client';
import type { ApiProject, ApiProjectInput, ApiProjectMember, ApiResource, ApiUser, Paginated } from '@/types/api';
import type { MemberRoleUid } from '@/types/base';

export async function fetchProjects(
  params: { scope?: 'mine' | 'all'; q?: string; page?: number; per_page?: number } = {}
) {
  return api.get<Paginated<ApiProject>>('projects', params);
}

export async function fetchProject(projectId: number) {
  const res = await api.get<ApiResource<ApiProject>>(`projects/${projectId}`);
  return res.data;
}

export async function createProject(payload: ApiProjectInput & { name: string }) {
  const res = await api.post<ApiResource<ApiProject>>('projects', payload);
  return res.data;
}

export async function updateProject(projectId: number, payload: ApiProjectInput) {
  const res = await api.patch<ApiResource<ApiProject>>(`projects/${projectId}`, payload);
  return res.data;
}

export async function deleteProject(projectId: number) {
  await api.delete<undefined>(`projects/${projectId}`);
}

export async function fetchMembers(projectId: number) {
  const res = await api.get<ApiResource<ApiProjectMember[]>>(`projects/${projectId}/members`);
  return res.data;
}

export async function addMember(projectId: number, userId: number, role: MemberRoleUid) {
  const res = await api.post<ApiResource<ApiProjectMember>>(`projects/${projectId}/members`, { user_id: userId, role });
  return res.data;
}

export async function updateMemberRole(projectId: number, memberId: number, role: MemberRoleUid) {
  const res = await api.patch<ApiResource<ApiProjectMember>>(`projects/${projectId}/members/${memberId}`, { role });
  return res.data;
}

export async function removeMember(projectId: number, memberId: number) {
  await api.delete<undefined>(`projects/${projectId}/members/${memberId}`);
}

export async function searchMemberCandidates(projectId: number, q: string) {
  const res = await api.get<ApiResource<ApiUser[]>>(`projects/${projectId}/member-candidates`, { q });
  return res.data;
}
