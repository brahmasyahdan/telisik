import { getTranslations } from 'next-intl/server';
import ReportsPage from './ReportsPage';
import { useReportPageMessages } from './messages';
import { LocaleCodeType } from '@/types/locale';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Reports' });
  return {
    title: `${t('reports')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; locale: string } }) {
  return <ReportsPage projectId={params.projectId} locale={params.locale} {...useReportPageMessages()} />;
}
