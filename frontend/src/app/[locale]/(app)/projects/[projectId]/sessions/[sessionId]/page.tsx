import { getTranslations } from 'next-intl/server';
import { useSessionPageMessages } from '../messages';
import SessionWorkspace from './SessionWorkspace';
import { LocaleCodeType } from '@/types/locale';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Sessions' });
  return {
    title: `${t('session')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; sessionId: string; locale: string } }) {
  return (
    <SessionWorkspace
      projectId={params.projectId}
      sessionId={params.sessionId}
      locale={params.locale}
      {...useSessionPageMessages()}
    />
  );
}
