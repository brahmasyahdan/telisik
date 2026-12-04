import { fetchUser } from '@/lib/api/users';
import { logError } from '@/utils/errorHandler';

/**
 * @deprecated Pakai `lib/api/users`. Dipertahankan sementara untuk halaman project (M2).
 */
async function findUser(_jwt: string, userId: number) {
  try {
    return await fetchUser(userId);
  } catch (error: unknown) {
    logError('Error fetching user', error);
  }
}

/**
 * @deprecated Diganti `GET /projects/{project}/member-candidates` di M2.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function searchUsers(_jwt: string, _projectId: number, _searchText: string) {
  return [];
}

export { findUser, searchUsers };
