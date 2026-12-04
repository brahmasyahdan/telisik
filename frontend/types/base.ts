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
  uid: 'automated' | 'automation-not-required' | 'cannot-be-automated' | 'obsolete';
};

export type TemplateType = {
  uid: 'text' | 'step';
};
