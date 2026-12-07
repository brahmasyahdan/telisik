import { getTranslations } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import { ProjectHome } from './ProjectHome';
import { LocaleCodeType } from '@/types/locale';
import { PriorityMessages } from '@/types/priority';
import { TestTypeMessages } from '@/types/testType';
import { TestRunCaseStatusMessages } from '@/types/status';
import type { BugSeverityMessages } from '@/types/bug';
import { pickMessages } from '@/utils/messages';

export type HomeMessages = {
  folders: string;
  testCases: string;
  testRuns: string;
  progress: string;
  testClassification: string;
  byType: string;
  byPriority: string;
  tags: string;
  activeRuns: string;
  recentRuns: string;
  noRuns: string;
  activity: string;
  bugs: string;
  activeBugs: string;
  bugsBySeverity: string;
  noActiveBugs: string;
};

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Home' });
  return {
    title: `${t('home')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; locale: string } }) {
  const t = useTranslations('Home');
  const messages = {
    folders: t('Folders'),
    testCases: t('test_cases'),
    testRuns: t('test_runs'),
    progress: t('progress'),
    testClassification: t('test_classification'),
    byType: t('by_type'),
    byPriority: t('by_priority'),
    tags: t('tags'),
    activeRuns: t('active_runs'),
    recentRuns: t('recent_runs'),
    noRuns: t('no_runs'),
    activity: t('activity'),
    bugs: t('bugs'),
    activeBugs: t('active_bugs'),
    bugsBySeverity: t('bugs_by_severity'),
    noActiveBugs: t('no_active_bugs'),
  };

  const rcst = useTranslations('RunCaseStatus');
  const testRunCaseStatusMessages: TestRunCaseStatusMessages = {
    untested: rcst('untested'),
    passed: rcst('passed'),
    failed: rcst('failed'),
    blocked: rcst('blocked'),
    retest: rcst('retest'),
    skipped: rcst('skipped'),
  };

  const tt = useTranslations('Type');
  const testTypeMessages: TestTypeMessages = {
    other: tt('other'),
    security: tt('security'),
    performance: tt('performance'),
    accessibility: tt('accessibility'),
    functional: tt('functional'),
    acceptance: tt('acceptance'),
    usability: tt('usability'),
    smoke_sanity: tt('smoke_sanity'),
    compatibility: tt('compatibility'),
    destructive: tt('destructive'),
    regression: tt('regression'),
    automated: tt('automated'),
    manual: tt('manual'),
  };

  const pt = useTranslations('Priority');
  const priorityMessages: PriorityMessages = {
    critical: pt('critical'),
    high: pt('high'),
    medium: pt('medium'),
    low: pt('low'),
  };

  const severityMessages: BugSeverityMessages = pickMessages(useTranslations('BugSeverity'), [
    'critical',
    'major',
    'minor',
    'trivial',
  ] as const);

  return (
    <>
      <ProjectHome
        projectId={params.projectId}
        locale={params.locale}
        messages={messages}
        testRunCaseStatusMessages={testRunCaseStatusMessages}
        testTypeMessages={testTypeMessages}
        priorityMessages={priorityMessages}
        severityMessages={severityMessages}
      />
    </>
  );
}
