'use client';
import { createContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { addToast } from '@heroui/react';
import {
  isSignedIn as tokenIsSinedIn,
  isAdmin as tokenIsAdmin,
  isProjectOnwer as tokenIsProjectOnwer,
  isProjectManager as tokenIsProjectManager,
  isProjectDeveloper as tokenIsProjectDeveloper,
  isProjectReporter as tokenIsProjectReporter,
  checkSignInPage as tokenCheckSignInPage,
  fetchMyRoles,
} from './token';
import { logError } from './errorHandler';
import { ProjectRoleType, TokenContextType, TokenType, UserType } from '@/types/user';
import { TokenProps } from '@/types/user';
import { useRouter, usePathname } from '@/src/i18n/routing';
import { onUnauthorized, setApiLocale, setAuthToken } from '@/lib/api/client';
import { logout as apiLogout } from '@/lib/api/auth';
const LOCAL_STORAGE_KEY = 'telisik-auth-token';

const emptyToken: TokenType = {
  access_token: '',
  expires_at: 0,
  user: null,
};

function storeTokenToLocalStorage(token: TokenType) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(token));
}

function removeTokenFromLocalStorage() {
  localStorage.removeItem(LOCAL_STORAGE_KEY);
}

const defaultContext: TokenContextType = {
  token: emptyToken,
  isSignedIn: () => false,
  isAdmin: () => false,
  isProjectOwner: () => {
    return false;
  },
  isProjectManager: () => {
    return false;
  },
  isProjectDeveloper: () => {
    return false;
  },
  isProjectReporter: () => {
    return false;
  },
  refreshProjectRoles: () => {},
  setToken: () => {},
  storeTokenToLocalStorage,
  removeTokenFromLocalStorage,
  updateUser: () => {},
  signOut: async () => {},
};
const TokenContext = createContext<TokenContextType>(defaultContext);

const TokenProvider = ({ toastMessages, locale, children }: TokenProps) => {
  const router = useRouter();
  const pathname = usePathname();

  const [hasRestoreFinished, setHasRestoreFinished] = useState(false);
  const [token, setTokenState] = useState<TokenType>(emptyToken);
  const [projectRoles, setProjectRoles] = useState<ProjectRoleType[]>([]);

  // Token disinkronkan ke API client secara sinkron agar request berikutnya langsung memakainya.
  const setToken = useCallback((next: TokenType) => {
    setAuthToken(next?.access_token || null);
    setTokenState(next);
  }, []);

  const updateUser = useCallback((user: UserType) => {
    setTokenState((prev) => {
      const next = { ...prev, user };
      storeTokenToLocalStorage(next);
      return next;
    });
  }, []);

  const clearSession = useCallback(() => {
    setToken(emptyToken);
    setProjectRoles([]);
    removeTokenFromLocalStorage();
  }, [setToken]);

  const signOut = useCallback(async () => {
    try {
      await apiLogout();
    } catch (error: unknown) {
      logError('Error signing out', error);
    }
    clearSession();
  }, [clearSession]);

  // 401 dari API: sesi kedaluwarsa/dicabut -> hapus sesi dan arahkan ke login.
  const toastRef = useRef(toastMessages);
  toastRef.current = toastMessages;
  useEffect(() => {
    onUnauthorized(() => {
      clearSession();
      if (toastRef.current) {
        addToast({ title: 'Error', description: toastRef.current.sessionExpired, color: 'danger' });
      }
      router.push('/account/signin', { locale: locale });
    });
    return () => onUnauthorized(null);
  }, [clearSession, router, locale]);

  useEffect(() => {
    setApiLocale(locale ?? null);
  }, [locale]);

  // Semua fungsi & nilai context dimemo: objek context hanya berubah saat token/peran berubah,
  // sehingga efek di halaman yang bergantung padanya tidak memuat ulang data di setiap render.
  const isSignedIn = useCallback(() => tokenIsSinedIn(token), [token]);
  const isAdmin = useCallback(() => tokenIsAdmin(token), [token]);
  const isProjectOwner = useCallback(
    (projectId: number) => tokenIsProjectOnwer(projectRoles, projectId),
    [projectRoles]
  );
  const isProjectManager = useCallback(
    (projectId: number) => tokenIsProjectManager(projectRoles, projectId),
    [projectRoles]
  );
  const isProjectDeveloper = useCallback(
    (projectId: number) => tokenIsProjectDeveloper(projectRoles, projectId),
    [projectRoles]
  );
  const isProjectReporter = useCallback(
    (projectId: number) => tokenIsProjectReporter(projectRoles, projectId),
    [projectRoles]
  );

  const refreshProjectRoles = useCallback(async () => {
    if (!hasRestoreFinished || !token?.access_token) {
      return;
    }

    setProjectRoles(await fetchMyRoles());
  }, [hasRestoreFinished, token?.access_token]);

  const tokenContext = useMemo(
    () => ({
      token,
      projectRoles,
      isSignedIn,
      isAdmin,
      isProjectOwner,
      isProjectManager,
      isProjectDeveloper,
      isProjectReporter,
      setToken,
      refreshProjectRoles,
      storeTokenToLocalStorage,
      removeTokenFromLocalStorage,
      updateUser,
      signOut,
    }),
    [
      token,
      projectRoles,
      isSignedIn,
      isAdmin,
      isProjectOwner,
      isProjectManager,
      isProjectDeveloper,
      isProjectReporter,
      setToken,
      refreshProjectRoles,
      updateUser,
      signOut,
    ]
  );

  // Pulihkan sesi dari localStorage sekali saat mount.
  useEffect(() => {
    const tokenString = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (tokenString) {
      try {
        setToken(JSON.parse(tokenString) as TokenType);
      } catch {
        removeTokenFromLocalStorage();
      }
    }
    setHasRestoreFinished(true);
  }, [setToken]);

  useEffect(() => {
    if (!hasRestoreFinished) {
      return;
    }

    const ret = tokenCheckSignInPage(token, pathname);
    if (!ret.ok) {
      if (ret.reason === 'notoken') {
        if (toastMessages) {
          addToast({
            title: 'Error',
            description: toastMessages.needSignedIn,
            color: 'danger',
          });
        }
      } else if (ret.reason === 'expired') {
        if (toastMessages) {
          addToast({
            title: 'Error',
            description: toastMessages.sessionExpired,
            color: 'danger',
          });
        }
      }

      router.push(ret.redirectPath, { locale: locale });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, hasRestoreFinished]);

  useEffect(() => {
    refreshProjectRoles();
  }, [refreshProjectRoles]);

  return <TokenContext.Provider value={tokenContext}>{children}</TokenContext.Provider>;
};

export { TokenContext };
export default TokenProvider;
