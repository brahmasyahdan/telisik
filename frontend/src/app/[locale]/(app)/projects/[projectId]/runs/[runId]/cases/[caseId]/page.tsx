import { useTranslations } from 'next-intl';
import DetailPane from './DetailPane';
import type { RunDetailMessages } from '@/types/run';
import type { PriorityMessages } from '@/types/priority';
import type { TestTypeMessages } from '@/types/testType';
import type { AttachmentMessages } from '@/types/attachment';
import type { TestRunCaseStatusMessages } from '@/types/status';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import { pickMessages } from '@/utils/messages';
import { BUG_LINK_MESSAGE_KEYS } from '@/types/bugLink';

export default function Page({
  params,
}: {
  params: { projectId: string; runId: string; caseId: string; locale: string };
}) {
  const t = useTranslations('Run');
  const messages: RunDetailMessages = {
    title: t('title'),
    description: t('description'),
    priority: t('priority'),
    type: t('type'),
    tags: t('tags'),
    testDetail: t('test_detail'),
    steps: t('steps'),
    preconditions: t('preconditions'),
    expectedResult: t('expected_result'),
    detailsOfTheStep: t('details_of_the_step'),
    caseDetail: t('case_detail'),
    comments: t('comments'),
    attachments: t('attachments'),
    history: t('history'),
    recordResult: t('record_result'),
    status: t('status'),
    durationSeconds: t('duration_seconds'),
    note: t('note'),
    submit: t('submit'),
    resultRecorded: t('result_recorded'),
    failedToSave: t('failed_to_save'),
    resultsInRun: t('results_in_run'),
    historyOtherRuns: t('history_other_runs'),
    noResults: t('no_results'),
    deletedCase: t('deleted_case'),
    deletedRun: t('deleted_run'),
    assignee: t('assignee'),
    unassigned: t('unassigned'),
    parameters: t('parameters'),
    notFound: t('not_found'),
    bugs: t('bugs'),
    createBug: t('create_bug'),
    noLinkedBugs: t('no_linked_bugs'),
    failedCreateBugHint: t('failed_create_bug_hint'),
  };

  const pt = useTranslations('Priority');
  const priorityMessages: PriorityMessages = {
    critical: pt('critical'),
    high: pt('high'),
    medium: pt('medium'),
    low: pt('low'),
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

  const rcst = useTranslations('RunCaseStatus');
  const statusMessages: TestRunCaseStatusMessages = {
    untested: rcst('untested'),
    passed: rcst('passed'),
    failed: rcst('failed'),
    blocked: rcst('blocked'),
    retest: rcst('retest'),
    skipped: rcst('skipped'),
  };

  const ct = useTranslations('Comments');
  const commentMessages = {
    comments: ct('comments'),
    noComments: ct('no_comments'),
    addComment: ct('add_comment'),
    save: ct('save'),
    cancel: ct('cancel'),
    placeholder: ct('placeholder'),
    notIncludedInRun: ct('not_included_in_run'),
    commentAdded: ct('comment_added'),
    failedToAddComment: ct('failed_to_add_comment'),
    commentUpdated: ct('comment_updated'),
    failedToUpdateComment: ct('failed_to_update_comment'),
    commentDeleted: ct('comment_deleted'),
    failedToDeleteComment: ct('failed_to_delete_comment'),
  };

  const at = useTranslations('Attachments');
  const attachmentMessages: AttachmentMessages = {
    attachments: at('attachments'),
    noAttachments: at('no_attachments'),
    clickToUpload: at('click_to_upload'),
    orDragAndDrop: at('or_drag_and_drop'),
    maxFileSize: at('max_file_size'),
    download: at('download'),
    close: at('close'),
    delete: at('delete'),
    notIncludedInRun: at('not_included_in_run'),
    attachmentUploaded: at('attachment_uploaded'),
    failedToUploadAttachment: at('failed_to_upload_attachment'),
    attachmentDeleted: at('attachment_deleted'),
    failedToDeleteAttachment: at('failed_to_delete_attachment'),
  };

  const severityMessages: BugSeverityMessages = pickMessages(useTranslations('BugSeverity'), [
    'critical',
    'major',
    'minor',
    'trivial',
  ] as const);
  const bst = useTranslations('BugStatus');
  const bugStatusMessages: BugStatusMessages = {
    open: bst('open'),
    in_progress: bst('in_progress'),
    resolved: bst('resolved'),
    closed: bst('closed'),
    reopened: bst('reopened'),
  };

  return (
    <DetailPane
      projectId={params.projectId}
      runCaseId={params.caseId}
      locale={params.locale}
      messages={messages}
      priorityMessages={priorityMessages}
      testTypeMessages={testTypeMessages}
      statusMessages={statusMessages}
      commentMessages={commentMessages}
      attachmentMessages={attachmentMessages}
      severityMessages={severityMessages}
      bugStatusMessages={bugStatusMessages}
      linkMessages={pickMessages(useTranslations('BugLinks'), BUG_LINK_MESSAGE_KEYS)}
    />
  );
}
