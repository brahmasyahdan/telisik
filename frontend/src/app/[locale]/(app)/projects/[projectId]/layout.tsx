import { useTranslations } from 'next-intl';
import Sidebar from './Sidebar';
import { ProjectMessages } from '@/types/project';

export default function SidebarLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  const t = useTranslations('Project');
  const messages: ProjectMessages = {
    toggleSidebar: t('toggle_sidebar'),
    home: t('home'),
    testCases: t('test_cases'),
    testRuns: t('test_runs'),
    bugs: t('bugs'),
    sessions: t('sessions'),
    reports: t('reports'),
    members: t('members'),
    settings: t('settings'),
    menu: t('menu'),
    back: t('back'),
  };

  return (
    <>
      {/* Mobile: bilah menu di atas konten; md+: sidebar di kiri. min-w-0 agar tabel lebar
          menggulir di dalam kontennya sendiri, bukan melebarkan seluruh halaman. */}
      <div className="flex flex-col md:flex-row border-t-1 dark:border-neutral-700 min-h-[calc(100vh-64px)]">
        <Sidebar messages={messages} locale={locale} />
        <div className="flex min-w-0 flex-1">
          <div className="min-w-0 flex-grow">{children}</div>
        </div>
      </div>
    </>
  );
}
