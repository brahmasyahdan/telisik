import { getTranslations } from 'next-intl/server';
import BugsPage from './BugsPage';
import { useBugPageMessages } from './messages';
import { LocaleCodeType } from '@/types/locale';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Bugs' });
  return {
    title: `${t('bug_list')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; locale: string } }) {
  const { messages, severityMessages, statusMessages, priorityMessages } = useBugPageMessages();

  return (
    <BugsPage
      projectId={params.projectId}
      locale={params.locale}
      messages={messages}
      severityMessages={severityMessages}
      statusMessages={statusMessages}
      priorityMessages={priorityMessages}
    />
  );
}
