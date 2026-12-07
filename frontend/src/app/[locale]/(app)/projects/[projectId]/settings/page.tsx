import { getTranslations } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import SettingsPage from './SettingsPage';
import type { TemplatesMessages } from '@/types/templates';
import { LocaleCodeType } from '@/types/locale';
import { ProjectDialogMessages } from '@/types/project';
import { AUTO_BUG_MESSAGE_KEYS, PUBLIC_PAGE_MESSAGE_KEYS, SettingsMessages } from '@/types/settings';
import { JIRA_MESSAGE_KEYS } from '@/types/integration';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import { pickMessages } from '@/utils/messages';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Settings' });
  return {
    title: `${t('project_management')} | Telisik`,
    robots: { index: false, follow: false },
  };
}

export default function Page({ params }: { params: { projectId: string; locale: string } }) {
  const t = useTranslations('Settings');
  const messages: SettingsMessages = {
    projectManagement: t('project_management'),
    projectName: t('project_name'),
    projectDetail: t('project_detail'),
    projectOwner: t('project_owner'),
    editProject: t('edit_project'),
    public: t('public'),
    publicity: t('publicity'),
    private: t('private'),
    deleteProject: t('delete_project'),
    delete: t('delete'),
    close: t('close'),
    areYouSure: t('are_you_sure'),
    tagManagement: t('tag_management'),
    tagName: t('tag_name'),
    addTag: t('add_tag'),
    noTagsAvailable: t('no_tags_available'),
    deleteTag: t('delete_tag'),
    areYouSureDeleteTag: t('are_you_sure_delete_tag'),
    tagCreated: t('tag_created'),
    tagUpdated: t('tag_updated'),
    tagDeleted: t('tag_deleted'),
    tagErrorEmpty: t('tag_error_empty'),
    tagErrorMinLength: t('tag_error_min_length'),
    tagErrorMaxLength: t('tag_error_max_length'),
    tagErrorCreate: t('tag_error_create'),
    tagErrorUpdate: t('tag_error_update'),
    tagErrorDelete: t('tag_error_delete'),
  };

  const pt = useTranslations('ProjectDialog');
  const projectDialogMessages: ProjectDialogMessages = {
    project: pt('project'),
    projectName: pt('project_name'),
    projectDetail: pt('project_detail'),
    public: pt('public'),
    private: pt('private'),
    ifYouMakePublic: pt('if_you_make_public'),
    close: pt('close'),
    create: pt('create'),
    update: pt('update'),
    pleaseEnter: pt('please_enter'),
  };

  const tm = useTranslations('Templates');
  const templatesMessages: TemplatesMessages = {
    customFields: tm('custom_fields'),
    caseTemplates: tm('case_templates'),
    label: tm('label'),
    key: tm('key'),
    type: tm('type'),
    options: tm('options'),
    optionsHint: tm('options_hint'),
    required: tm('required'),
    addField: tm('add_field'),
    editField: tm('edit_field'),
    noFields: tm('no_fields'),
    name: tm('name'),
    default: tm('default'),
    isDefault: tm('is_default'),
    fields: tm('fields'),
    addTemplate: tm('add_template'),
    editTemplate: tm('edit_template'),
    noTemplates: tm('no_templates'),
    save: tm('save'),
    cancel: tm('cancel'),
    delete: tm('delete'),
    edit: tm('edit'),
    saved: tm('saved'),
    deleted: tm('deleted'),
    confirmDeleteField: tm('confirm_delete_field'),
    confirmDeleteTemplate: tm('confirm_delete_template'),
    typeText: tm('type_text'),
    typeNumber: tm('type_number'),
    typeSelect: tm('type_select'),
    typeMultiSelect: tm('type_multi_select'),
    typeDate: tm('type_date'),
    typeCheckbox: tm('type_checkbox'),
    casesCount: tm('cases_count'),
  };

  const jiraMessages = pickMessages(useTranslations('Jira'), JIRA_MESSAGE_KEYS);
  const publicPageMessages = pickMessages(useTranslations('Settings'), PUBLIC_PAGE_MESSAGE_KEYS);
  const severityMessages: BugSeverityMessages = pickMessages(useTranslations('BugSeverity'), [
    'critical',
    'major',
    'minor',
    'trivial',
  ] as const);
  const st = useTranslations('BugStatus');
  const statusMessages: BugStatusMessages = {
    open: st('open'),
    in_progress: st('in_progress'),
    resolved: st('resolved'),
    closed: st('closed'),
    reopened: st('reopened'),
  };

  return (
    <>
      <SettingsPage
        projectId={params.projectId}
        messages={messages}
        projectDialogMessages={projectDialogMessages}
        templatesMessages={templatesMessages}
        jiraMessages={jiraMessages}
        publicPageMessages={publicPageMessages}
        autoBugMessages={pickMessages(useTranslations('Settings'), AUTO_BUG_MESSAGE_KEYS)}
        severityMessages={severityMessages}
        statusMessages={statusMessages}
        locale={params.locale}
      />
    </>
  );
}
