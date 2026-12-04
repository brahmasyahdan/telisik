import type { TestTypeUid } from './api/testCase';

type TestTypeUidType = TestTypeUid;

type TestTypeType = {
  uid: TestTypeUidType;
  chartColor: string;
};

type TestTypeMessages = {
  other: string;
  security: string;
  performance: string;
  accessibility: string;
  functional: string;
  acceptance: string;
  usability: string;
  smoke_sanity: string;
  compatibility: string;
  destructive: string;
  regression: string;
  automated: string;
  manual: string;
};

export type { TestTypeUidType, TestTypeType, TestTypeMessages };
