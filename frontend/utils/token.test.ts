import { describe, expect, test } from 'vitest';
import {
  isPrivatePath,
  checkSignInPage,
  isAdmin,
  isProjectManager,
  isProjectDeveloper,
  isProjectReporter,
  sessionFromAuthResponse,
} from './token';

describe('check account path', () => {
  test('"account/" is private', () => {
    expect(isPrivatePath('/account')).toBe(true);
  });
  test('"account/signin" is public', () => {
    expect(isPrivatePath('/account/signin')).toBe(false);
  });
  test('"account/signup" is public', () => {
    expect(isPrivatePath('/account/signup')).toBe(false);
  });
});

describe('check admin path', () => {
  test('"admin/" is private', () => {
    expect(isPrivatePath('/admin')).toBe(true);
  });
  test('"admin/something" is private', () => {
    expect(isPrivatePath('/admin/signin')).toBe(true);
  });
});

describe('check projects path', () => {
  test('"projects/" is private', () => {
    expect(isPrivatePath('/projects')).toBe(true);
  });
  test('"projects/1" is private', () => {
    expect(isPrivatePath('/projects/1')).toBe(true);
  });
});

const validAdminToken = {
  access_token: 'loremipsumdolorsitametconsecteturadipiscingelit',
  expires_at: Infinity,
  user: {
    id: 1,
    email: 'admin@example.com',
    name: 'admin',
    is_admin: true,
    avatar_url: null,
    created_at: '2024-06-01T00:18:03.859Z',
  },
};

const validUserToken = {
  access_token: 'loremipsumdolorsitametconsecteturadipiscingelit',
  expires_at: Infinity,
  user: {
    id: 2,
    email: 'user@example.com',
    name: 'user',
    is_admin: false,
    avatar_url: null,
    created_at: '2024-06-01T00:18:03.859Z',
  },
};

const expiredUserToken = {
  access_token: 'loremipsumdolorsitametconsecteturadipiscingelit',
  expires_at: 1717200000000,
  user: {
    id: 2,
    email: 'user@example.com',
    name: 'user',
    is_admin: false,
    avatar_url: null,
    created_at: '2024-06-01T00:18:03.859Z',
  },
};

describe('check user is admin or not', () => {
  test('user with admin role is admin', () => {
    expect(isAdmin(validAdminToken)).toBe(true);
  });

  test('user with user role is not admin', () => {
    expect(isAdmin(validUserToken)).toBe(false);
  });
});

describe('check sign in', () => {
  test('Access to public paths by not signed user will be allowed', () => {
    const token = {
      access_token: '',
      expires_at: 0,
      user: null,
    };

    const privatePath = '/';
    expect(checkSignInPage(token, privatePath)).toStrictEqual({
      ok: true,
      reason: '',
      redirectPath: '',
    });
  });

  test('Access to private paths by not signed user in will be redirected', () => {
    const token = {
      access_token: '',
      expires_at: 0,
      user: null,
    };

    const privatePath = '/account';
    expect(checkSignInPage(token, privatePath)).toStrictEqual({
      ok: false,
      reason: 'notoken',
      redirectPath: '/account/signin',
    });
  });

  test('Access to private paths by signed in user will be allowed', () => {
    const privatePath = '/account';
    expect(checkSignInPage(validAdminToken, privatePath)).toStrictEqual({
      ok: true,
      reason: '',
      redirectPath: '',
    });
  });

  test('Access to private paths by user whose token expired will be redirected', () => {
    const privatePath = '/account';
    expect(checkSignInPage(expiredUserToken, privatePath)).toStrictEqual({
      ok: false,
      reason: 'expired',
      redirectPath: '/account/signin',
    });
  });
});

describe('project roles hierarchy', () => {
  const roles = [
    { project_id: 1, is_owner: true, role: null },
    { project_id: 2, is_owner: false, role: 'developer' as const },
    { project_id: 3, is_owner: false, role: 'reporter' as const },
  ];

  test('owner has every role', () => {
    expect(isProjectManager(roles, 1)).toBe(true);
    expect(isProjectReporter(roles, 1)).toBe(true);
  });

  test('developer is also reporter but not manager', () => {
    expect(isProjectManager(roles, 2)).toBe(false);
    expect(isProjectDeveloper(roles, 2)).toBe(true);
    expect(isProjectReporter(roles, 2)).toBe(true);
  });

  test('reporter is only reporter', () => {
    expect(isProjectDeveloper(roles, 3)).toBe(false);
    expect(isProjectReporter(roles, 3)).toBe(true);
  });

  test('non member has no role', () => {
    expect(isProjectReporter(roles, 99)).toBe(false);
  });
});

describe('session from auth response', () => {
  test('converts ISO expiry to epoch ms', () => {
    const session = sessionFromAuthResponse({
      token: 'abc',
      token_type: 'Bearer',
      expires_at: '2030-01-01T00:00:00+00:00',
      user: { id: 1, name: 'A', is_admin: false, avatar_url: null, created_at: null },
    });
    expect(session.access_token).toBe('abc');
    expect(session.expires_at).toBe(Date.UTC(2030, 0, 1));
  });

  test('null expiry never expires', () => {
    const session = sessionFromAuthResponse({
      token: 'abc',
      token_type: 'Bearer',
      expires_at: null,
      user: { id: 1, name: 'A', is_admin: false, avatar_url: null, created_at: null },
    });
    expect(session.expires_at).toBe(Number.MAX_SAFE_INTEGER);
  });
});
