import type { RunCaseStatusUid, RunStatusUid } from './api/testRun';

type RunStatusUidType = RunStatusUid;

type RunStatusType = {
  uid: RunStatusUidType;
  color: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
};

type RunStatusMessages = Record<RunStatusUid, string>;

type TestRunCaseStatusUidType = RunCaseStatusUid;

type TestRunCaseStatusType = {
  uid: TestRunCaseStatusUidType;
  color: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  chartColor: string;
};

type TestRunCaseStatusMessages = Record<RunCaseStatusUid, string>;

export type {
  RunStatusUidType,
  RunStatusType,
  RunStatusMessages,
  TestRunCaseStatusUidType,
  TestRunCaseStatusType,
  TestRunCaseStatusMessages,
};
