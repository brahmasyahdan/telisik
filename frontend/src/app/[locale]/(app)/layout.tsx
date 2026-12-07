import Header from './Header';
import { LocaleCodeType } from '@/types/locale';

/** Layout aplikasi internal (header dengan menu project, akun, admin). */
export default function AppLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: LocaleCodeType };
}) {
  return (
    <div className="relative flex flex-col min-h-screen light:bg-neutral-50 dark:bg-neutral-800">
      <Header locale={locale} />
      <main>{children}</main>
    </div>
  );
}
