'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
import { Input, Select, SelectItem, Divider, Tooltip, addToast, Badge, Spinner } from '@heroui/react';
import { Save, Plus, ArrowLeft, Circle, Copy } from 'lucide-react';
import CaseStepsEditor, { newStep } from './CaseStepsEditor';
import CaseTagsEditor from './CaseTagsEditor';
import AsyncButton from '@/components/AsyncButton';
import AttachmentsEditor from '@/components/AttachmentsEditor';
import Comments from '@/components/Comments';
import RelatedBugs from '@/components/RelatedBugs';
import CustomFieldsEditor from '@/components/CustomFieldsEditor';
import RichTextEditor from '@/components/RichTextEditor';
import { fetchCase, updateCase, duplicateCase } from '@/lib/api/cases';
import { uploadCaseAttachments, deleteAttachment } from '@/lib/api/attachments';
import { fetchCaseTemplates } from '@/lib/api/templates';
import { isApiError } from '@/lib/api/client';
import { priorities, testTypes, automationStatus, contentModes, findByUid } from '@/config/selection';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { useFormGuard } from '@/utils/formGuard';
import { CaseType, CaseMessages, StepType } from '@/types/case';
import { PriorityMessages } from '@/types/priority';
import { TestTypeMessages } from '@/types/testType';
import { AutomationStatusMessages } from '@/types/base';
import { CommentMessages } from '@/types/comment';
import type { ApiCaseTemplate, ApiTag, CustomFieldValue } from '@/types/api';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { BugLinkMessages } from '@/types/bugLink';
import { logError } from '@/utils/errorHandler';

type Props = {
  projectId: string;
  folderId: string;
  caseId: string;
  messages: CaseMessages;
  testTypeMessages: TestTypeMessages;
  priorityMessages: PriorityMessages;
  automationStatusMessages: AutomationStatusMessages;
  commentMessages: CommentMessages;
  linkMessages: BugLinkMessages;
  severityMessages: BugSeverityMessages;
  bugStatusMessages: BugStatusMessages;
  locale: string;
};

function toEditorSteps(testCase: CaseType): StepType[] {
  return (testCase.steps ?? []).map((step) => newStep(step.action, step.expected ?? ''));
}

function selectedKey(keys: 'all' | Set<React.Key>): string | undefined {
  return keys === 'all' ? undefined : (Array.from(keys)[0] as string | undefined);
}

export default function CaseEditor({
  projectId,
  folderId,
  caseId,
  messages,
  testTypeMessages,
  priorityMessages,
  automationStatusMessages,
  commentMessages,
  linkMessages,
  severityMessages,
  bugStatusMessages,
  locale,
}: Props) {
  const tokenContext = useContext(TokenContext);
  const router = useRouter();
  const isDeveloper = tokenContext.isProjectDeveloper(Number(projectId));

  const [testCase, setTestCase] = useState<CaseType | null>(null);
  const [steps, setSteps] = useState<StepType[]>([]);
  const [selectedTags, setSelectedTags] = useState<Pick<ApiTag, 'id' | 'name'>[]>([]);
  const [templates, setTemplates] = useState<ApiCaseTemplate[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useFormGuard(isDirty, messages.areYouSureLeave);

  const isSignedIn = tokenContext.isSignedIn();

  useEffect(() => {
    const load = async () => {
      if (!isSignedIn) return;
      try {
        const [data, templateList] = await Promise.all([
          fetchCase(Number(caseId)),
          fetchCaseTemplates(Number(projectId)).catch(() => [] as ApiCaseTemplate[]),
        ]);
        setTestCase(data);
        setSteps(toEditorSteps(data));
        setSelectedTags(data.tags ?? []);
        setTemplates(templateList);
        setIsDirty(false);
      } catch (error: unknown) {
        logError('Error fetching case data', error);
      }
    };
    load();
  }, [isSignedIn, caseId, projectId]);

  const template = useMemo(
    () => templates.find((t) => t.id === testCase?.case_template_id) ?? null,
    [templates, testCase?.case_template_id]
  );

  if (!testCase) {
    return (
      <div className="flex justify-center p-10">
        <Spinner />
      </div>
    );
  }

  const patch = (changes: Partial<CaseType>) => {
    setTestCase({ ...testCase, ...changes });
    setIsDirty(true);
  };

  const onSave = async () => {
    if (!testCase.title.trim()) {
      setFieldErrors({ title: messages.pleaseEnterTitle });
      return;
    }
    setIsUpdating(true);
    setFieldErrors({});
    try {
      const saved = await updateCase(testCase.id, {
        title: testCase.title,
        external_id: testCase.external_id || null,
        description: testCase.description || null,
        preconditions: testCase.preconditions || null,
        expected_result: testCase.expected_result || null,
        content_mode: testCase.content_mode,
        type: testCase.type,
        priority: testCase.priority,
        automation_status: testCase.automation_status,
        case_template_id: testCase.case_template_id,
        custom_values: testCase.custom_values,
        steps:
          testCase.content_mode === 'steps'
            ? steps
                .filter((s) => s.action.replace(/<[^>]*>/g, '').trim() !== '')
                .map((s) => ({ action: s.action, expected: s.expected || null }))
            : undefined,
        tag_ids: selectedTags.map((tag) => tag.id),
      });
      setTestCase(saved);
      setSteps(toEditorSteps(saved));
      setIsDirty(false);
      addToast({ title: 'Success', color: 'success', description: messages.updatedTestCase });
    } catch (error: unknown) {
      logError('Error updating test case', error);
      if (isApiError(error) && error.isValidation) {
        const errors: Record<string, string> = {};
        Object.entries(error.errors).forEach(([key, list]) => {
          errors[key.replace(/^custom_values\./, 'cf:')] = list[0];
        });
        setFieldErrors(errors);
      }
      addToast({ title: 'Error', description: messages.errorUpdatingTestCase, color: 'danger' });
    } finally {
      setIsUpdating(false);
    }
  };

  const onDuplicate = async () => {
    try {
      const copy = await duplicateCase(testCase.id);
      addToast({ title: 'Success', color: 'success', description: messages.caseDuplicated });
      router.push(`/projects/${projectId}/folders/${copy.folder_id}/cases/${copy.id}`, { locale });
    } catch (error: unknown) {
      logError('Error duplicating case', error);
    }
  };

  const onUpload = async (files: File[]) => {
    try {
      const uploaded = await uploadCaseAttachments(testCase.id, files);
      setTestCase((prev) => (prev ? { ...prev, attachments: [...uploaded, ...(prev.attachments ?? [])] } : prev));
    } catch (error: unknown) {
      logError('Error uploading attachments', error);
      const detail = isApiError(error) ? Object.values(error.errors).flat()[0] || error.message : undefined;
      addToast({ title: 'Error', color: 'danger', description: detail });
    }
  };

  const onAttachmentDelete = async (attachmentId: number) => {
    try {
      await deleteAttachment(attachmentId);
      setTestCase((prev) =>
        prev ? { ...prev, attachments: (prev.attachments ?? []).filter((a) => a.id !== attachmentId) } : prev
      );
    } catch (error: unknown) {
      logError('Error deleting attachment', error);
    }
  };

  const customFieldErrors = Object.fromEntries(
    Object.entries(fieldErrors)
      .filter(([key]) => key.startsWith('cf:'))
      .map(([key, value]) => [key.slice(3), value])
  );
  const priority = findByUid(priorities, testCase.priority);

  return (
    <>
      <div className="border-b-1 dark:border-neutral-700 w-full p-3 flex items-center justify-between gap-2">
        <div className="flex items-center min-w-0">
          <Tooltip content={messages.backToCases} placement="left">
            <AsyncButton
              isIconOnly
              size="sm"
              className="rounded-full bg-neutral-50 dark:bg-neutral-600 shrink-0"
              aria-label={messages.backToCases}
              onPress={() => router.push(`/projects/${projectId}/folders/${folderId}/cases`, { locale: locale })}
            >
              <ArrowLeft size={16} />
            </AsyncButton>
          </Tooltip>
          <h3 className="font-bold ms-2 truncate">
            {testCase.external_id && <span className="text-neutral-500 me-2">{testCase.external_id}</span>}
            {testCase.title}
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <AsyncButton
            startContent={<Copy size={16} />}
            size="sm"
            variant="bordered"
            isDisabled={!isDeveloper}
            onPress={onDuplicate}
          >
            {messages.duplicate}
          </AsyncButton>
          <AsyncButton
            startContent={
              <Badge isInvisible={!isDirty} color="danger" size="sm" content="" shape="circle">
                <Save size={16} />
              </Badge>
            }
            size="sm"
            isDisabled={!isDeveloper}
            color="primary"
            isLoading={isUpdating}
            onPress={onSave}
          >
            {isUpdating ? messages.updating : messages.update}
          </AsyncButton>
        </div>
      </div>

      <div className="p-5 max-w-5xl">
        <h6 className="font-bold">{messages.basic}</h6>
        <div className="flex flex-col md:flex-row gap-3 mt-3">
          <Input
            size="sm"
            type="text"
            variant="bordered"
            label={messages.title}
            value={testCase.title}
            isDisabled={!isDeveloper}
            isInvalid={Boolean(fieldErrors.title)}
            errorMessage={fieldErrors.title}
            onValueChange={(title) => patch({ title })}
            className="md:grow"
          />
          <Input
            size="sm"
            type="text"
            variant="bordered"
            label={messages.externalId}
            value={testCase.external_id ?? ''}
            isDisabled={!isDeveloper}
            isInvalid={Boolean(fieldErrors.external_id)}
            errorMessage={fieldErrors.external_id}
            onValueChange={(external_id) => patch({ external_id })}
            className="md:max-w-48"
          />
        </div>

        <div className="mt-3">
          <RichTextEditor
            label={messages.description}
            placeholder={messages.testCaseDescription}
            value={testCase.description}
            isDisabled={!isDeveloper}
            onChange={(description) => patch({ description })}
          />
        </div>

        <CaseTagsEditor
          projectId={projectId}
          selectedTags={selectedTags}
          onChange={(tags) => {
            setSelectedTags(tags);
            setIsDirty(true);
          }}
          messages={messages}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
          <Select
            size="sm"
            variant="bordered"
            label={messages.priority}
            isDisabled={!isDeveloper}
            selectedKeys={[testCase.priority]}
            disallowEmptySelection
            onSelectionChange={(keys) => {
              const uid = findByUid(priorities, selectedKey(keys))?.uid;
              if (uid) patch({ priority: uid });
            }}
            startContent={priority && <Circle size={8} color={priority.color} fill={priority.color} />}
          >
            {priorities.map((p) => (
              <SelectItem key={p.uid}>{priorityMessages[p.uid]}</SelectItem>
            ))}
          </Select>

          <Select
            size="sm"
            variant="bordered"
            label={messages.type}
            isDisabled={!isDeveloper}
            selectedKeys={[testCase.type]}
            disallowEmptySelection
            onSelectionChange={(keys) => {
              const uid = findByUid(testTypes, selectedKey(keys))?.uid;
              if (uid) patch({ type: uid });
            }}
          >
            {testTypes.map((type) => (
              <SelectItem key={type.uid}>{testTypeMessages[type.uid]}</SelectItem>
            ))}
          </Select>

          <Select
            size="sm"
            variant="bordered"
            label={messages.automationStatus}
            isDisabled={!isDeveloper}
            selectedKeys={[testCase.automation_status]}
            disallowEmptySelection
            onSelectionChange={(keys) => {
              const uid = findByUid(automationStatus, selectedKey(keys))?.uid;
              if (uid) patch({ automation_status: uid });
            }}
          >
            {automationStatus.map((status) => (
              <SelectItem key={status.uid}>{automationStatusMessages[status.uid]}</SelectItem>
            ))}
          </Select>

          <Select
            size="sm"
            variant="bordered"
            label={messages.caseTemplate}
            isDisabled={!isDeveloper}
            selectedKeys={[testCase.case_template_id ? String(testCase.case_template_id) : 'none']}
            disallowEmptySelection
            onSelectionChange={(keys) => {
              const key = selectedKey(keys);
              patch({ case_template_id: !key || key === 'none' ? null : Number(key) });
            }}
          >
            {[
              <SelectItem key="none">{messages.noTemplate}</SelectItem>,
              ...templates.map((t) => <SelectItem key={String(t.id)}>{t.name}</SelectItem>),
            ]}
          </Select>

          <Select
            size="sm"
            variant="bordered"
            label={messages.template}
            isDisabled={!isDeveloper}
            selectedKeys={[testCase.content_mode]}
            disallowEmptySelection
            onSelectionChange={(keys) => {
              const uid = findByUid(contentModes, selectedKey(keys))?.uid;
              if (uid) patch({ content_mode: uid });
            }}
          >
            {contentModes.map((mode) => (
              <SelectItem key={mode.uid}>{mode.uid === 'steps' ? messages.steps : messages.text}</SelectItem>
            ))}
          </Select>
        </div>

        {template && template.fields && template.fields.length > 0 && (
          <>
            <Divider className="my-6" />
            <h6 className="font-bold mb-3">{messages.customFields}</h6>
            <CustomFieldsEditor
              fields={template.fields}
              values={testCase.custom_values}
              isDisabled={!isDeveloper}
              errors={customFieldErrors}
              onChange={(custom_values: Record<string, CustomFieldValue>) => patch({ custom_values })}
            />
          </>
        )}

        <Divider className="my-6" />
        <h6 className="font-bold">{messages.testDetail}</h6>
        <div className="mt-3">
          <RichTextEditor
            label={messages.preconditions}
            value={testCase.preconditions}
            isDisabled={!isDeveloper}
            onChange={(preconditions) => patch({ preconditions })}
          />
        </div>

        {testCase.content_mode === 'text' ? (
          <div className="mt-3">
            <RichTextEditor
              label={messages.expectedResult}
              value={testCase.expected_result}
              isDisabled={!isDeveloper}
              onChange={(expected_result) => patch({ expected_result })}
            />
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex items-center mb-3">
              <h6 className="font-bold">{messages.steps}</h6>
              <AsyncButton
                startContent={<Plus size={16} />}
                size="sm"
                isDisabled={!isDeveloper}
                color="primary"
                className="ms-3"
                onPress={() => {
                  setSteps([newStep(), ...steps]);
                  setIsDirty(true);
                }}
              >
                {messages.newStep}
              </AsyncButton>
            </div>
            <CaseStepsEditor
              isDisabled={!isDeveloper}
              steps={steps}
              onChange={(next) => {
                setSteps(next);
                setIsDirty(true);
              }}
              messages={messages}
            />
          </div>
        )}

        <Divider className="my-6" />
        <h6 className="font-bold">{messages.attachments}</h6>
        <AttachmentsEditor
          isDisabled={!isDeveloper}
          attachments={testCase.attachments ?? []}
          onUpload={onUpload}
          onDelete={onAttachmentDelete}
          messages={messages}
        />

        <Divider className="my-6" />
        <h6 className="font-bold mb-3">{linkMessages.relatedBugs}</h6>
        <RelatedBugs
          projectId={Number(projectId)}
          testCaseId={testCase.id}
          locale={locale}
          messages={linkMessages}
          severityMessages={severityMessages}
          bugStatusMessages={bugStatusMessages}
        />

        <Divider className="my-6" />
        <h6 className="font-bold mb-3">{messages.comments}</h6>
        <Comments
          projectId={projectId}
          commentableType="cases"
          commentableId={testCase.id}
          messages={commentMessages}
        />

        {testCase.updated_at && (
          <p className="text-xs text-neutral-500 mt-6">
            {messages.lastUpdated}: {new Date(testCase.updated_at).toLocaleString()}
            {testCase.updated_by ? ` · ${testCase.updated_by.name}` : ''}
          </p>
        )}
      </div>
    </>
  );
}
