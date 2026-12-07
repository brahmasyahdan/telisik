import { useTranslations } from 'next-intl';
import PublicHeader from './PublicHeader';
import { LocaleCodeType } from '@/types/locale';

/** Layout halaman publik (tanpa login), terpisah dari layout aplikasi. */
export default function PublicLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: LocaleCodeType };
}) {
  const t = useTranslations('PublicBugs');

  return (
    <div className="flex flex-col min-h-screen bg-default-50 dark:bg-neutral-900">
      <PublicHeader locale={locale} />
      <main className="flex-grow">{children}</main>
      <footer className="py-6 text-center text-xs text-default-400">{t('powered_by')}</footer>
    </div>
  );
}
