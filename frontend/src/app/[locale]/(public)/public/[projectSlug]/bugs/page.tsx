import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPublicDate, getBugLabelMessages } from '../messages';
import PublicBugFilters, { PublicFilterMessages } from './PublicBugFilters';
import { fetchPublicBugs, fetchPublicProject, parsePublicQuery, publicQueryString } from '@/lib/public/bugs';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import { Link } from '@/src/i18n/routing';
import { bugSeverities } from '@/config/selection';

type Props = {
  params: { locale: string; projectSlug: string };
  searchParams: Record<string, string | string[] | undefined>;
};

export async function generateMetadata({ params: { locale, projectSlug } }: Props) {
  const project = await fetchPublicProject(projectSlug, locale);
  const t = await getTranslations({ locale, namespace: 'PublicBugs' });
  if (!project) {
    return { title: `${t('not_found_title')} | Telisik`, robots: { index: false, follow: false } };
  }
  return {
    title: `${t('public_bug_list')} – ${project.name}`,
    description: project.description || t('intro'),
    robots: project.noindex ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export default async function Page({ params: { locale, projectSlug }, searchParams }: Props) {
  const query = parsePublicQuery(searchParams);
  const [project, bugs] = await Promise.all([
    fetchPublicProject(projectSlug, locale),
    fetchPublicBugs(projectSlug, query, locale),
  ]);
  if (!project || !bugs) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: 'PublicBugs' });
  const { severityMessages, statusMessages } = await getBugLabelMessages(locale);
  const filterMessages: PublicFilterMessages = {
    search: t('search'),
    status: t('status'),
    severity: t('severity'),
    allStatuses: t('all_statuses'),
    active: t('active'),
    allSeverities: t('all_severities'),
    sort: t('sort'),
    sortNewest: t('sort_newest'),
    sortUpdated: t('sort_updated'),
    sortSeverity: t('sort_severity'),
    sortNumber: t('sort_number'),
    reset: t('reset'),
  };
  const basePath = `/public/${encodeURIComponent(projectSlug)}/bugs`;
  const { current_page: page, last_page: lastPage } = bugs.meta;
  const resolvedCount = (project.stats.by_status.resolved ?? 0) + (project.stats.by_status.closed ?? 0);

  return (
    <div className="container mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-5">
      <section>
        <h1 className="text-2xl font-bold">{project.name}</h1>
        <p className="text-default-500">{t('public_bug_list')}</p>
        {project.description && <p className="mt-2 text-sm whitespace-pre-wrap">{project.description}</p>}
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-medium border-1 border-divider bg-background p-3">
          <p className="text-xs text-default-500">{t('total_public')}</p>
          <p className="text-2xl font-bold">{project.stats.total}</p>
        </div>
        <div className="rounded-medium border-1 border-divider bg-background p-3">
          <p className="text-xs text-default-500">{t('active_bugs')}</p>
          <p className="text-2xl font-bold">{project.stats.active}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {bugSeverities
              .filter((severity) => (project.stats.active_by_severity[severity.uid] ?? 0) > 0)
              .map((severity) => (
                <span key={severity.uid} className="text-xs text-default-500">
                  {severityMessages[severity.uid]}: {project.stats.active_by_severity[severity.uid]}
                </span>
              ))}
          </div>
        </div>
        <div className="rounded-medium border-1 border-divider bg-background p-3">
          <p className="text-xs text-default-500">{t('resolved_bugs')}</p>
          <p className="text-2xl font-bold">{resolvedCount}</p>
        </div>
      </section>

      <PublicBugFilters
        query={query}
        messages={filterMessages}
        severityMessages={severityMessages}
        statusMessages={statusMessages}
      />

      {bugs.data.length === 0 ? (
        <p className="py-10 text-center text-default-500">
          {project.stats.total === 0 ? t('no_public_bugs') : t('no_bugs_found')}
        </p>
      ) : (
        <ul className="space-y-2">
          {bugs.data.map((bug) => (
            <li key={bug.number}>
              <Link
                href={`${basePath}/${bug.number}`}
                className="block rounded-medium border-1 border-divider bg-background p-3 hover:border-primary transition-colors"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-default-500 text-sm">#{bug.number}</span>
                  <span className="font-semibold">{bug.title}</span>
                </div>
                {bug.public_summary && (
                  <p className="mt-1 text-sm text-default-600 line-clamp-2 whitespace-pre-wrap">{bug.public_summary}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-default-500">
                  <BugSeverityChip severity={bug.severity} messages={severityMessages} />
                  <BugStatusChip status={bug.status} messages={statusMessages} />
                  {bug.environment && <span>{bug.environment}</span>}
                  <span>
                    {t('reported')}: {formatPublicDate(bug.created_at, locale)}
                  </span>
                  {bug.resolved_at && (
                    <span>
                      {t('resolved')}: {formatPublicDate(bug.resolved_at, locale)}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {lastPage > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="pagination">
          {page > 1 ? (
            <Link
              href={`${basePath}${publicQueryString(query, { page: page - 1 })}`}
              className="inline-flex items-center gap-1 text-primary"
            >
              <ChevronLeft size={16} />
              {t('previous')}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-default-500">
            {t('page')} {page} {t('of')} {lastPage}
          </span>
          {page < lastPage ? (
            <Link
              href={`${basePath}${publicQueryString(query, { page: page + 1 })}`}
              className="inline-flex items-center gap-1 text-primary"
            >
              {t('next')}
              <ChevronRight size={16} />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
