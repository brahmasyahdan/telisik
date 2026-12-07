import { useTranslations } from 'next-intl';
import CaseEditor from './CaseEditor';
import { PriorityMessages } from '@/types/priority';
import { TestTypeMessages } from '@/types/testType';
import { AutomationStatusMessages } from '@/types/base';
import { CommentMessages } from '@/types/comment';
import { BUG_LINK_MESSAGE_KEYS } from '@/types/bugLink';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import { pickMessages } from '@/utils/messages';

export default function Page({
  params,
}: {
  params: {
    projectId: string;
    folderId: string;
    caseId: string;
    locale: string;
  };
}) {
  const t = useTranslations('Case');
  const messages = {
    backToCases: t('back_to_cases'),
    updating: t('updating'),
    update: t('update'),
    updatedTestCase: t('updated_test_case'),
    basic: t('basic'),
    title: t('title'),
    pleaseEnterTitle: t('please_enter_title'),
    description: t('description'),
    testCaseDescription: t('test_case_description'),
    priority: t('priority'),
    type: t('type'),
    template: t('template'),
    testDetail: t('test_detail'),
    preconditions: t('preconditions'),
    expectedResult: t('expected_result'),
    step: t('step'),
    text: t('text'),
    steps: t('steps'),
    newStep: t('new_step'),
    detailsOfTheStep: t('details_of_the_step'),
    deleteThisStep: t('delete_this_step'),
    insertStep: t('insert_step'),
    attachments: t('attachments'),
    delete: t('delete'),
    download: t('download'),
    close: t('close'),
    deleteFile: t('delete_file'),
    clickToUpload: t('click_to_upload'),
    orDragAndDrop: t('or_drag_and_drop'),
    maxFileSize: t('max_file_size'),
    areYouSureLeave: t('are_you_sure_leave'),
    tags: t('tags'),
    createTag: t('create_tag'),
    maxTagsLimit: t('max_tags_limit'),
    tagAlreadyExists: t('tag_already_exists'),
    tagCreatedAndAdded: t('tag_created_and_added'),
    errorCreatingTag: t('error_creating_tag'),
    errorUpdatingTestCase: t('error_updating_test_case'),
    searchOrCreateTag: t('search_or_create_tag'),
    noTagsSelected: t('no_tags_selected'),
    externalId: t('external_id'),
    automationStatus: t('automation_status'),
    caseTemplate: t('case_template'),
    noTemplate: t('no_template'),
    customFields: t('custom_fields'),
    comments: t('comments'),
    duplicate: t('duplicate'),
    caseDuplicated: t('case_duplicated'),
    lastUpdated: t('last_updated'),
  };

  const at = useTranslations('AutomationStatus');
  const automationStatusMessages: AutomationStatusMessages = {
    automated: at('automated'),
    automation_not_required: at('automation_not_required'),
    cannot_be_automated: at('cannot_be_automated'),
    obsolete: at('obsolete'),
  };

  const ct = useTranslations('Comments');
  const commentMessages: CommentMessages = {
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

  const priorityTranslation = useTranslations('Priority');
  const priorityMessages: PriorityMessages = {
    critical: priorityTranslation('critical'),
    high: priorityTranslation('high'),
    medium: priorityTranslation('medium'),
    low: priorityTranslation('low'),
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
    <CaseEditor
      projectId={params.projectId}
      folderId={params.folderId}
      caseId={params.caseId}
      messages={messages}
      testTypeMessages={testTypeMessages}
      priorityMessages={priorityMessages}
      automationStatusMessages={automationStatusMessages}
      commentMessages={commentMessages}
      linkMessages={pickMessages(useTranslations('BugLinks'), BUG_LINK_MESSAGE_KEYS)}
      severityMessages={severityMessages}
      bugStatusMessages={bugStatusMessages}
      locale={params.locale}
    />
  );
}
