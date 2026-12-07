'use client';
import { Bug } from 'lucide-react';
import DropdownLanguage from '@/components/DropdownLanguage';
import { usePathname, useRouter } from '@/src/i18n/routing';

/** Header halaman publik: tanpa menu aplikasi/akun, hanya merek dan pilihan bahasa. */
export default function PublicHeader({ locale }: { locale: string }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <header className="border-b border-divider bg-background">
      <div className="container mx-auto max-w-5xl flex items-center justify-between px-4 sm:px-6 h-14">
        <span className="flex items-center gap-2 font-bold">
          <Bug size={20} className="text-primary" />
          Telisik
        </span>
        <DropdownLanguage
          locale={locale}
          onChangeLocale={(next) => router.replace(`${pathname}${window.location.search}`, { locale: next })}
        />
      </div>
    </header>
  );
}
