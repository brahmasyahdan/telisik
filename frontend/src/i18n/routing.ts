import { useMemo } from 'react';
import { createNavigation } from 'next-intl/navigation';
import { defineRouting } from 'next-intl/routing';
import { startNavigationProgress } from '@/utils/navigationProgress';

export const routing = defineRouting({
  locales: ['id', 'en'],
  defaultLocale: 'id',
  localePrefix: {
    mode: 'always',
  },
});

const navigation = createNavigation(routing);

export const { Link, redirect, usePathname, getPathname } = navigation;

/** `useRouter` next-intl yang juga menyalakan progress bar saat push/replace ke halaman lain. */
export function useRouter() {
  const router = navigation.useRouter();
  return useMemo(
    () => ({
      ...router,
      push: (...args: Parameters<typeof router.push>) => {
        startNavigationProgress(typeof args[0] === 'string' ? args[0] : undefined);
        router.push(...args);
      },
      replace: (...args: Parameters<typeof router.replace>) => {
        startNavigationProgress(typeof args[0] === 'string' ? args[0] : undefined);
        router.replace(...args);
      },
    }),
    [router]
  );
}

export const NextUiLinkClasses =
  'data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-medium text-primary hover:underline hover:opacity-80 active:opacity-disabled transition-opacity underline-offset-4 dark:text-white';
