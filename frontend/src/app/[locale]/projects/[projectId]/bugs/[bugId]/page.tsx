import { getTranslations } from 'next-intl/server';
import BugEditor from '../BugEditor';
import { useBugPageMessages } from '../messages';
import { LocaleCodeType } from '@/types/locale';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Bugs' });
  return {
    title: `${t('bug')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; bugId: string; locale: string } }) {
  return (
    <BugEditor projectId={params.projectId} bugId={params.bugId} locale={params.locale} {...useBugPageMessages()} />
  );
}
