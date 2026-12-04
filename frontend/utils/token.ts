import { ProjectRoleType, TokenType } from '@/types/user';
import type { ApiResource, AuthTokenResponse } from '@/types/api';
import type { MemberRoleUid } from '@/types/base';
import { api } from '@/lib/api/client';
import { logError } from '@/utils/errorHandler';

/** Ubah respons login/register API menjadi sesi yang disimpan di localStorage. */
function sessionFromAuthResponse(res: AuthTokenResponse): TokenType {
  return {
    access_token: res.token,
    expires_at: res.expires_at ? Date.parse(res.expires_at) : Number.MAX_SAFE_INTEGER,
    user: res.user,
  };
}

function tokenExists(token: TokenType) {
  return Boolean(token && token.access_token && token.user && token.user.name);
}

function isTokenValid(token: TokenType) {
  return Date.now() < token.expires_at;
}

function isSignedIn(token: TokenType): boolean {
  return tokenExists(token) && isTokenValid(token);
}

function isAdmin(token: TokenType) {
  return isSignedIn(token) && token.user?.is_admin === true;
}

/** Peran user di semua project: `GET /me/project-roles`. */
async function fetchMyRoles(): Promise<ProjectRoleType[]> {
  try {
    const res = await api.get<ApiResource<ProjectRoleType[]>>('me/project-roles');
    return res.data;
  } catch (error: unknown) {
    logError('Error fetching project roles', error);
    return [];
  }
}

const roleRank: Record<MemberRoleUid, number> = {
  reporter: 1,
  developer: 2,
  manager: 3,
};

function findRole(projectRoles: ProjectRoleType[], projectId: number) {
  if (!projectRoles) return undefined;
  return projectRoles.find((role) => role.project_id === projectId);
}

/** Owner dianggap setara (atau lebih tinggi dari) Manager. */
function hasProjectRole(projectRoles: ProjectRoleType[], projectId: number, minimum: MemberRoleUid) {
  const found = findRole(projectRoles, projectId);
  if (!found) return false;
  if (found.is_owner) return true;
  return found.role !== null && roleRank[found.role] >= roleRank[minimum];
}

function isProjectOnwer(projectRoles: ProjectRoleType[], projectId: number) {
  return findRole(projectRoles, projectId)?.is_owner === true;
}

function isProjectManager(projectRoles: ProjectRoleType[], projectId: number) {
  return hasProjectRole(projectRoles, projectId, 'manager');
}

function isProjectDeveloper(projectRoles: ProjectRoleType[], projectId: number) {
  return hasProjectRole(projectRoles, projectId, 'developer');
}

function isProjectReporter(projectRoles: ProjectRoleType[], projectId: number) {
  return hasProjectRole(projectRoles, projectId, 'reporter');
}

// private paths are '/account', '/admin', '/projects/*'
const isPrivatePath = (pathname: string) => {
  return /^\/account(\/)?$/.test(pathname) || /^\/admin(\/.*)?$/.test(pathname) || /^\/projects(\/.*)?$/.test(pathname);
};

function checkSignInPage(token: TokenType, pathname: string) {
  const ret = {
    ok: true,
    reason: '',
    redirectPath: '',
  };

  if (isPrivatePath(pathname) && !isSignedIn(token)) {
    if (!tokenExists(token)) {
      ret.ok = false;
      ret.reason = 'notoken';
      ret.redirectPath = '/account/signin';
      return ret;
    }
    if (!isTokenValid(token)) {
      ret.ok = false;
      ret.reason = 'expired';
      ret.redirectPath = '/account/signin';
      return ret;
    }
  }

  return ret;
}

export {
  sessionFromAuthResponse,
  isSignedIn,
  isAdmin,
  isProjectOnwer,
  isProjectManager,
  isProjectDeveloper,
  isProjectReporter,
  isPrivatePath,
  checkSignInPage,
  fetchMyRoles,
};
