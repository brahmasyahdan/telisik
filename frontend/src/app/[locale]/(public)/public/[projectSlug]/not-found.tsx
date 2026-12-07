import { useTranslations } from 'next-intl';

export default function NotFound() {
  const t = useTranslations('PublicBugs');

  return (
    <div className="container mx-auto max-w-5xl px-4 sm:px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">{t('not_found_title')}</h1>
      <p className="mt-2 text-default-500">{t('not_found_body')}</p>
    </div>
  );
}
