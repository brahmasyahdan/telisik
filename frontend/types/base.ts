import type { AutomationStatusUid, ContentModeUid } from './api/testCase';

export type PageType = {
  params: {
    locale: string;
  };
};

export type GlobalRoleType = {
  uid: 'administrator' | 'user';
};

export type MemberRoleUid = 'manager' | 'developer' | 'reporter';

export type MemberRoleType = {
  uid: MemberRoleUid;
};

export type AutomationStatusType = {
  uid: AutomationStatusUid;
};

export type ContentModeType = {
  uid: ContentModeUid;
};

export type AutomationStatusMessages = Record<AutomationStatusUid, string>;
