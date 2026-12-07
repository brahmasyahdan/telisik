import type { ApiTestCase, ApiTestRunCase } from './api';

/** Baris tabel pemilihan case di editor run: case di folder + run case-nya (bila ada). */
type RunCaseRow = {
  testCase: ApiTestCase;
  /** Run case yang sudah tersimpan di server (null bila belum pernah masuk run). */
  runCase: ApiTestRunCase | null;
  /** Status inklusi lokal (bisa berbeda dari server sampai disimpan). */
  isIncluded: boolean;
};

type RunsMessages = {
  runList: string;
  run: string;
  newRun: string;
  editRun: string;
  deleteRun: string;
  id: string;
  name: string;
  description: string;
  status: string;
  progress: string;
  dueDate: string;
  lastUpdate: string;
  actions: string;
  runName: string;
  runDescription: string;
  close: string;
  create: string;
  update: string;
  pleaseEnter: string;
  noRunsFound: string;
  areYouSure: string;
  delete: string;
  search: string;
};

type RunMessages = {
  backToRuns: string;
  updating: string;
  update: string;
  updatedTestRun: string;
  export: string;
  progress: string;
  refresh: string;
  id: string;
  title: string;
  pleaseEnter: string;
  description: string;
  priority: string;
  status: string;
  dueDate: string;
  actions: string;
  selectTestCase: string;
  testCaseSelection: string;
  includeInRun: string;
  excludeFromRun: string;
  deletedCasesTitle: string;
  deletedCasesHint: string;
  removedOnSave: string;
  noCasesFound: string;
  areYouSureLeave: string;
  type: string;
  close: string;
  filter: string;
  clearAll: string;
  apply: string;
  selectStatus: string;
  pleaseSave: string;
  caseTitleOrDescription: string;
  selected: string;
  tags: string;
  selectTags: string;
  comments: string;
  assignee: string;
  unassigned: string;
  assignTo: string;
  assignedToMe: string;
  assignSelected: string;
  filterByAssignee: string;
  selectAssignee: string;
  searchAssignee: string;
  setStatus: string;
  resultRecorded: string;
  failedToSave: string;
  passRate: string;
  executed: string;
};

type RunDetailMessages = {
  title: string;
  description: string;
  priority: string;
  type: string;
  tags: string;
  testDetail: string;
  steps: string;
  preconditions: string;
  expectedResult: string;
  detailsOfTheStep: string;
  caseDetail: string;
  comments: string;
  attachments: string;
  history: string;
  recordResult: string;
  status: string;
  durationSeconds: string;
  note: string;
  submit: string;
  resultRecorded: string;
  failedToSave: string;
  resultsInRun: string;
  historyOtherRuns: string;
  noResults: string;
  deletedCase: string;
  deletedRun: string;
  assignee: string;
  unassigned: string;
  parameters: string;
  notFound: string;
  bugs: string;
  createBug: string;
  noLinkedBugs: string;
  failedCreateBugHint: string;
};

export type { RunCaseRow, RunsMessages, RunMessages, RunDetailMessages };
