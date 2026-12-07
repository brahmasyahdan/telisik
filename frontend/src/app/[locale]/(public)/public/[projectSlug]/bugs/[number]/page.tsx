import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { formatPublicDate, getBugLabelMessages } from '../../messages';
import { fetchPublicBug, fetchPublicProject } from '@/lib/public/bugs';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import { Link } from '@/src/i18n/routing';

type Props = { params: { locale: string; projectSlug: string; number: string } };

function parseNumber(value: string) {
  return /^\d{1,9}$/.test(value) ? Number(value) : null;
}

export async function generateMetadata({ params: { locale, projectSlug, number } }: Props) {
  const bugNumber = parseNumber(number);
  const [project, bug] = await Promise.all([
    fetchPublicProject(projectSlug, locale),
    bugNumber ? fetchPublicBug(projectSlug, bugNumber, locale) : null,
  ]);
  const t = await getTranslations({ locale, namespace: 'PublicBugs' });
  if (!project || !bug) {
    return { title: `${t('not_found_title')} | Telisik`, robots: { index: false, follow: false } };
  }
  return {
    title: `#${bug.number} ${bug.title} – ${project.name}`,
    description: bug.public_summary || undefined,
    robots: project.noindex ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export default async function Page({ params: { locale, projectSlug, number } }: Props) {
  const bugNumber = parseNumber(number);
  if (!bugNumber) {
    notFound();
  }
  const [project, bug] = await Promise.all([
    fetchPublicProject(projectSlug, locale),
    fetchPublicBug(projectSlug, bugNumber, locale),
  ]);
  if (!project || !bug) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: 'PublicBugs' });
  const { severityMessages, statusMessages } = await getBugLabelMessages(locale);

  return (
    <div className="container mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-4">
      <Link
        href={`/public/${encodeURIComponent(projectSlug)}/bugs`}
        className="inline-flex items-center gap-1 text-sm text-primary"
      >
        <ArrowLeft size={16} />
        {t('back_to_list')}
      </Link>

      <article className="rounded-medium border-1 border-divider bg-background p-4 sm:p-6 space-y-4">
        <header className="space-y-2">
          <p className="text-sm text-default-500">
            {project.name} · #{bug.number}
          </p>
          <h1 className="text-xl font-bold">{bug.title}</h1>
          <div className="flex flex-wrap gap-2">
            <BugSeverityChip severity={bug.severity} messages={severityMessages} />
            <BugStatusChip status={bug.status} messages={statusMessages} />
          </div>
        </header>

        <section>
          <h2 className="text-sm font-semibold mb-1">{t('summary')}</h2>
          <p className="text-sm whitespace-pre-wrap">{bug.public_summary || t('no_summary')}</p>
        </section>

        <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm">
          {bug.environment && (
            <>
              <dt className="text-default-500">{t('environment')}</dt>
              <dd>{bug.environment}</dd>
            </>
          )}
          <dt className="text-default-500">{t('reported')}</dt>
          <dd>{formatPublicDate(bug.created_at, locale)}</dd>
          <dt className="text-default-500">{t('updated')}</dt>
          <dd>{formatPublicDate(bug.updated_at, locale)}</dd>
          {bug.resolved_at && (
            <>
              <dt className="text-default-500">{t('resolved')}</dt>
              <dd>{formatPublicDate(bug.resolved_at, locale)}</dd>
            </>
          )}
        </dl>
      </article>
    </div>
  );
}
