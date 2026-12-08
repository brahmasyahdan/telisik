import { getTranslations } from 'next-intl/server';
import SessionsPage from './SessionsPage';
import { useSessionPageMessages } from './messages';
import { LocaleCodeType } from '@/types/locale';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Sessions' });
  return {
    title: `${t('session_list')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; locale: string } }) {
  return <SessionsPage projectId={params.projectId} locale={params.locale} {...useSessionPageMessages()} />;
}
