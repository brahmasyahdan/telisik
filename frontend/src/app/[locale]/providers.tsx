'use client';

import * as React from 'react';
import { HeroUIProvider } from '@heroui/react';
import { ToastProvider } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { ThemeProvider as NextThemesProvider, ThemeProviderProps } from 'next-themes';
import TokenProvider from '@/utils/TokenProvider';
import NavigationProgress from '@/components/NavigationProgress';
import ChunkErrorRecovery from '@/components/ChunkErrorRecovery';
import { startNavigationProgress } from '@/utils/navigationProgress';
import { TokenProps } from '@/types/user';

export interface ProvidersProps {
  children: React.ReactNode;
  themeProps?: ThemeProviderProps;
  tokenProps?: TokenProps;
}

export function Providers({ children, themeProps, tokenProps }: ProvidersProps) {
  const router = useRouter();

  return (
    <HeroUIProvider
      navigate={(href, options) => {
        startNavigationProgress(href);
        router.push(href, options);
      }}
    >
      <NextThemesProvider {...themeProps}>
        <ToastProvider />
        <NavigationProgress />
        <ChunkErrorRecovery />
        <TokenProvider {...tokenProps}>{children}</TokenProvider>
      </NextThemesProvider>
    </HeroUIProvider>
  );
}
