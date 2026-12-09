import { getTranslations } from 'next-intl/server';
import { useReportPageMessages } from '../../messages';
import SavedReportView from './SavedReportView';
import { LocaleCodeType } from '@/types/locale';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Reports' });
  return {
    title: `${t('saved_reports')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; reportId: string; locale: string } }) {
  return (
    <SavedReportView
      projectId={params.projectId}
      reportId={params.reportId}
      locale={params.locale}
      {...useReportPageMessages()}
    />
  );
}
