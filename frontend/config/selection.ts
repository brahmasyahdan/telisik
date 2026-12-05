import { AutomationStatusType, ContentModeType, GlobalRoleType, MemberRoleType } from '@/types/base';
import { RunStatusType, TestRunCaseStatusType } from '@/types/status';
import { TestTypeType } from '@/types/testType';
import { PriorityType } from '@/types/priority';
import { LocaleType } from '@/types/locale';
import { BugSeverityType, BugStatusType } from '@/types/bug';

const roles: GlobalRoleType[] = [{ uid: 'administrator' }, { uid: 'user' }];
const memberRoles: MemberRoleType[] = [{ uid: 'manager' }, { uid: 'developer' }, { uid: 'reporter' }];

const categoricalPalette = ['#fba91e', '#6ea56c', '#3ac6e1', '#feda2f', '#f15f47', '#244470', '#9c80bb', '#f595a6'];

/** Bahasa yang didukung. Bahasa Indonesia adalah default. */
const locales: LocaleType[] = [
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'en', name: 'English' },
];

// The status of each test run
const testRunStatus: RunStatusType[] = [
  { uid: 'new', color: 'default' },
  { uid: 'in_progress', color: 'primary' },
  { uid: 'under_review', color: 'warning' },
  { uid: 'rejected', color: 'danger' },
  { uid: 'done', color: 'success' },
  { uid: 'closed', color: 'secondary' },
];

// The status of each test case in test run
const testRunCaseStatus: TestRunCaseStatusType[] = [
  {
    uid: 'untested',
    color: 'primary',
    chartColor: '#3ac6e1',
  },
  { uid: 'passed', color: 'success', chartColor: '#6ea56c' },
  { uid: 'failed', color: 'danger', chartColor: '#f15f47' },
  { uid: 'blocked', color: 'secondary', chartColor: '#7c3aed' },
  { uid: 'retest', color: 'warning', chartColor: '#fba91e' },
  { uid: 'skipped', color: 'default', chartColor: '#71717a' },
];

const priorities: PriorityType[] = [
  { uid: 'critical', color: '#bb3e03', chartColor: '#bb3e03' },
  { uid: 'high', color: '#ca6702', chartColor: '#ca6702' },
  { uid: 'medium', color: '#ee9b00', chartColor: '#ee9b00' },
  { uid: 'low', color: '#94d2bd', chartColor: '#94d2bd' },
];

const testTypes: TestTypeType[] = [
  { uid: 'other', chartColor: categoricalPalette[0] },
  { uid: 'security', chartColor: categoricalPalette[1] },
  { uid: 'performance', chartColor: categoricalPalette[2] },
  { uid: 'accessibility', chartColor: categoricalPalette[3] },
  { uid: 'functional', chartColor: categoricalPalette[4] },
  { uid: 'acceptance', chartColor: categoricalPalette[5] },
  { uid: 'usability', chartColor: categoricalPalette[6] },
  { uid: 'smoke_sanity', chartColor: categoricalPalette[7] },
  { uid: 'compatibility', chartColor: categoricalPalette[0] },
  { uid: 'destructive', chartColor: categoricalPalette[1] },
  { uid: 'regression', chartColor: categoricalPalette[2] },
  { uid: 'automated', chartColor: categoricalPalette[3] },
  { uid: 'manual', chartColor: categoricalPalette[4] },
];

const automationStatus: AutomationStatusType[] = [
  { uid: 'automated' },
  { uid: 'automation_not_required' },
  { uid: 'cannot_be_automated' },
  { uid: 'obsolete' },
];

/** Mode isi test case: teks bebas atau langkah-langkah. */
const contentModes: ContentModeType[] = [{ uid: 'steps' }, { uid: 'text' }];

/** Severity bug, dari yang paling parah. */
const bugSeverities: BugSeverityType[] = [
  { uid: 'critical', color: 'danger', chartColor: '#dc2626' },
  { uid: 'major', color: 'warning', chartColor: '#f97316' },
  { uid: 'minor', color: 'primary', chartColor: '#3b82f6' },
  { uid: 'trivial', color: 'default', chartColor: '#a1a1aa' },
];

/** Status bug sesuai alur kerja: open → in_progress → resolved → closed (atau reopened). */
const bugStatuses: BugStatusType[] = [
  { uid: 'open', color: 'primary' },
  { uid: 'in_progress', color: 'warning' },
  { uid: 'resolved', color: 'success' },
  { uid: 'closed', color: 'default' },
  { uid: 'reopened', color: 'danger' },
];

/** Cari entri berdasarkan uid (nilai string dari API). */
function findByUid<T extends { uid: string }>(list: T[], uid: string | null | undefined): T | undefined {
  return list.find((entry) => entry.uid === uid);
}

export {
  roles,
  memberRoles,
  locales,
  priorities,
  testTypes,
  automationStatus,
  contentModes,
  findByUid,
  testRunStatus,
  testRunCaseStatus,
  bugSeverities,
  bugStatuses,
};
