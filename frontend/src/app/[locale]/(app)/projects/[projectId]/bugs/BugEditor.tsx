'use client';
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Alert,
  Card,
  CardBody,
  Checkbox,
  Divider,
  Input,
  Select,
  SelectItem,
  Spinner,
  Switch,
  Tab,
  Tabs,
  Textarea,
  addToast,
} from '@heroui/react';
import { ArrowLeft, Save, Trash } from 'lucide-react';
import dayjs from 'dayjs';
import {
  BugFormState,
  changedFields,
  emptyBugForm,
  formFromBug,
  formFromDraft,
  isBugFormDirty,
  toPayload,
} from './bugForm';
import type { BugPageMessages } from './messages';
import BugJiraPanel from './BugJiraPanel';
import AsyncButton from '@/components/AsyncButton';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import RichTextEditor from '@/components/RichTextEditor';
import AttachmentsEditor from '@/components/AttachmentsEditor';
import Comments from '@/components/Comments';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import TestCasePicker from '@/components/TestCasePicker';
import UserAvatar from '@/components/UserAvatar';
import {
  createBug,
  createBugFromRunCase,
  deleteBug,
  fetchBug,
  fetchRunCaseBugDraft,
  updateBug,
  uploadBugAttachments,
} from '@/lib/api/bugs';
import { deleteAttachment } from '@/lib/api/attachments';
import { fetchMembers } from '@/lib/api/projects';
import { fetchFolders } from '@/lib/api/folders';
import { isApiError } from '@/lib/api/client';
import { bugSeverities, bugStatuses, priorities } from '@/config/selection';
import { Link, NextUiLinkClasses, useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { useFormGuard } from '@/utils/formGuard';
import { logError } from '@/utils/errorHandler';
import type { ApiBug, ApiFolder, ApiProjectMember } from '@/types/api';

type Props = BugPageMessages & {
  projectId: string;
  /** Tidak ada = membuat bug baru (opsional dari `?runCaseId=`). */
  bugId?: string;
  locale: string;
};

/** Urutkan folder sebagai pohon (induk lalu anak) dengan kedalaman untuk indentasi. */
function flattenFolders(folders: ApiFolder[]): { folder: ApiFolder; depth: number }[] {
  const children = new Map<number | null, ApiFolder[]>();
  folders.forEach((folder) => {
    const list = children.get(folder.parent_id) ?? [];
    list.push(folder);
    children.set(folder.parent_id, list);
  });
  const result: { folder: ApiFolder; depth: number }[] = [];
  const walk = (parentId: number | null, depth: number) => {
    (children.get(parentId) ?? [])
      .sort((a, b) => a.position - b.position)
      .forEach((folder) => {
        result.push({ folder, depth });
        walk(folder.id, depth + 1);
      });
  };
  walk(null, 0);
  return result;
}

function formatDate(value: string | null | undefined) {
  return value ? dayjs(value).format('YYYY/MM/DD HH:mm') : '-';
}

export default function BugEditor({
  projectId,
  bugId,
  locale,
  messages,
  severityMessages,
  statusMessages,
  priorityMessages,
  commentMessages,
  attachmentMessages,
  jiraMessages,
  linkMessages,
}: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const searchParams = useSearchParams();
  const numericProjectId = Number(projectId);
  const runCaseId = bugId ? null : Number(searchParams.get('runCaseId')) || null;
  const isCreate = !bugId;

  const canReport = context.isAdmin() || context.isProjectReporter(numericProjectId);
  const canManage = context.isAdmin() || context.isProjectManager(numericProjectId);

  const [bug, setBug] = useState<ApiBug | null>(null);
  const [initial, setInitial] = useState<BugFormState>(emptyBugForm);
  const [form, setForm] = useState<BugFormState>(emptyBugForm);
  const [members, setMembers] = useState<ApiProjectMember[]>([]);
  const [folders, setFolders] = useState<ApiFolder[]>([]);
  const [draftAttachments, setDraftAttachments] = useState(0);
  const [copyAttachments, setCopyAttachments] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTitleInvalid, setIsTitleInvalid] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const isDirty = isBugFormDirty(initial, form);
  // Setelah menyimpan bug baru, navigasi ke halaman detail tidak perlu konfirmasi.
  useFormGuard(isDirty && !isSaving, messages.areYouSureLeave);

  const canDelete = !!bug && (canManage || (canReport && bug.reporter?.id === context.token.user?.id));
  const isReadOnly = !canReport;

  const isSignedIn = context.isSignedIn();
  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [loadedMembers, loadedFolders] = await Promise.all([
        fetchMembers(numericProjectId),
        fetchFolders(numericProjectId),
      ]);
      setMembers(loadedMembers);
      setFolders(loadedFolders);

      if (bugId) {
        const loaded = await fetchBug(Number(bugId));
        setBug(loaded);
        setInitial(formFromBug(loaded));
        setForm(formFromBug(loaded));
      } else if (runCaseId) {
        const draft = await fetchRunCaseBugDraft(runCaseId);
        // isian otomatis belum disimpan: bandingkan dengan form kosong agar dianggap berubah
        setForm(formFromDraft(draft));
        setDraftAttachments(draft.attachments_count);
      }
      setIsNotFound(false);
    } catch (error: unknown) {
      logError('Error loading bug', error);
      setIsNotFound(true);
    } finally {
      setIsLoading(false);
    }
  }, [numericProjectId, bugId, runCaseId]);

  useEffect(() => {
    if (isSignedIn) load();
  }, [isSignedIn, load]);

  const update = <K extends keyof BugFormState>(key: K, value: BugFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const onSave = async () => {
    if (form.title.trim() === '') {
      setIsTitleInvalid(true);
      return;
    }
    setIsSaving(true);
    try {
      if (bug) {
        const saved = await updateBug(bug.id, changedFields(initial, form));
        setBug(saved);
        setInitial(formFromBug(saved));
        setForm(formFromBug(saved));
        addToast({ title: 'Success', color: 'success', description: messages.saved });
        setIsSaving(false);
        return;
      }

      const created = runCaseId
        ? await createBugFromRunCase(runCaseId, { ...toPayload(form), copy_attachments: copyAttachments })
        : await createBug(numericProjectId, toPayload(form));
      addToast({ title: 'Success', color: 'success', description: messages.created });
      router.replace(`/projects/${projectId}/bugs/${created.id}`, { locale });
    } catch (error: unknown) {
      logError('Error saving bug', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : messages.failedToSave,
      });
      setIsSaving(false);
    }
  };

  const onDelete = async () => {
    if (!bug) return;
    try {
      await deleteBug(bug.id);
      router.push(`/projects/${projectId}/bugs`, { locale });
    } catch (error: unknown) {
      logError('Error deleting bug', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  const onUploadAttachments = async (files: File[]) => {
    if (!bug) return;
    try {
      const uploaded = await uploadBugAttachments(bug.id, files);
      setBug({ ...bug, attachments: [...uploaded, ...(bug.attachments ?? [])] });
      addToast({ title: 'Success', color: 'success', description: attachmentMessages.attachmentUploaded });
    } catch (error: unknown) {
      logError('Error uploading bug attachments', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : attachmentMessages.failedToUploadAttachment,
      });
    }
  };

  const onDeleteAttachment = async (attachmentId: number) => {
    if (!bug) return;
    try {
      await deleteAttachment(attachmentId);
      setBug({ ...bug, attachments: (bug.attachments ?? []).filter((a) => a.id !== attachmentId) });
      addToast({ title: 'Success', color: 'success', description: attachmentMessages.attachmentDeleted });
    } catch (error: unknown) {
      logError('Error deleting attachment', error);
      addToast({ title: 'Error', color: 'danger', description: attachmentMessages.failedToDeleteAttachment });
    }
  };

  const folderOptions = useMemo(() => flattenFolders(folders), [folders]);
  const memberOptions = members.flatMap((member) => (member.user ? [member.user] : []));

  if (isLoading) {
    return (
      <div className="flex justify-center p-10">
        <Spinner size="sm" />
      </div>
    );
  }
  if (isNotFound) {
    return (
      <div className="container mx-auto max-w-3xl p-6">
        <Alert color="warning" title={messages.notFound} />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-6xl pt-6 px-4 sm:px-6 pb-16 flex-grow">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex items-center gap-2 min-w-0">
          <AsyncButton
            isIconOnly
            size="sm"
            variant="light"
            aria-label={messages.backToList}
            onPress={() => router.push(`/projects/${projectId}/bugs`, { locale })}
          >
            <ArrowLeft size={16} />
          </AsyncButton>
          <h3 className="font-bold truncate">
            {bug ? (
              <>
                <span className="text-default-400 font-normal">#{bug.number}</span> {bug.title}
              </>
            ) : (
              messages.newBug
            )}
          </h3>
          {bug && (
            <div className="hidden sm:flex gap-1">
              <BugStatusChip status={bug.status} messages={statusMessages} />
              <BugSeverityChip severity={bug.severity} messages={severityMessages} />
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {bug && (
            <AsyncButton
              size="sm"
              color="danger"
              variant="flat"
              startContent={<Trash size={16} />}
              isDisabled={!canDelete}
              onPress={() => setIsDeleteOpen(true)}
            >
              {messages.delete}
            </AsyncButton>
          )}
          <AsyncButton
            size="sm"
            color="primary"
            startContent={<Save size={16} />}
            isLoading={isSaving}
            isDisabled={isReadOnly || (!isCreate && !isDirty)}
            onPress={onSave}
          >
            {isCreate ? messages.create : messages.save}
          </AsyncButton>
        </div>
      </div>

      {runCaseId && <Alert className="mb-4" color="primary" variant="faded" title={messages.fromRunCase} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4 min-w-0">
          <Input
            size="sm"
            variant="bordered"
            label={messages.title}
            isRequired
            isReadOnly={isReadOnly}
            value={form.title}
            maxLength={255}
            isInvalid={isTitleInvalid}
            errorMessage={isTitleInvalid ? messages.pleaseEnterTitle : undefined}
            onValueChange={(value) => {
              update('title', value);
              setIsTitleInvalid(false);
            }}
          />
          <RichTextEditor
            label={messages.description}
            value={form.description}
            isDisabled={isReadOnly}
            onChange={(html) => update('description', html)}
          />
          <RichTextEditor
            label={messages.stepsToReproduce}
            value={form.steps_to_reproduce}
            isDisabled={isReadOnly}
            onChange={(html) => update('steps_to_reproduce', html)}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <RichTextEditor
              label={messages.expectedResult}
              value={form.expected_result}
              isDisabled={isReadOnly}
              onChange={(html) => update('expected_result', html)}
            />
            <RichTextEditor
              label={messages.actualResult}
              value={form.actual_result}
              isDisabled={isReadOnly}
              onChange={(html) => update('actual_result', html)}
            />
          </div>

          {isCreate && runCaseId && draftAttachments > 0 && (
            <Checkbox size="sm" isSelected={copyAttachments} onValueChange={setCopyAttachments}>
              {messages.copyAttachments} ({draftAttachments})
            </Checkbox>
          )}

          {bug && (
            <Tabs aria-label="Bug tabs" size="sm" className="pt-4">
              <Tab key="attachments" title={`${messages.attachments} (${bug.attachments?.length ?? 0})`}>
                {(bug.attachments?.length ?? 0) === 0 && (
                  <p className="text-sm text-default-500 mb-3">{attachmentMessages.noAttachments}</p>
                )}
                <AttachmentsEditor
                  isDisabled={isReadOnly}
                  attachments={bug.attachments ?? []}
                  onUpload={onUploadAttachments}
                  onDelete={onDeleteAttachment}
                  messages={attachmentMessages}
                  inputId={`bug-${bug.id}-files`}
                />
              </Tab>
              <Tab key="comments" title={`${messages.comments} (${bug.comments_count ?? 0})`}>
                <Comments
                  projectId={projectId}
                  commentableType="bugs"
                  commentableId={bug.id}
                  messages={commentMessages}
                />
              </Tab>
            </Tabs>
          )}
        </div>

        <div className="space-y-4 h-fit">
          <Card shadow="none" className="border-1 border-divider h-fit">
            <CardBody className="space-y-3">
              <Select
                size="sm"
                label={messages.status}
                selectedKeys={[form.status]}
                disallowEmptySelection
                isDisabled={isReadOnly}
                onSelectionChange={(keys) => update('status', Array.from(keys)[0] as BugFormState['status'])}
              >
                {bugStatuses.map((entry) => (
                  <SelectItem key={entry.uid}>{statusMessages[entry.uid]}</SelectItem>
                ))}
              </Select>
              <Select
                size="sm"
                label={messages.severity}
                selectedKeys={[form.severity]}
                disallowEmptySelection
                isDisabled={isReadOnly}
                onSelectionChange={(keys) => update('severity', Array.from(keys)[0] as BugFormState['severity'])}
              >
                {bugSeverities.map((entry) => (
                  <SelectItem key={entry.uid}>{severityMessages[entry.uid]}</SelectItem>
                ))}
              </Select>
              <Select
                size="sm"
                label={messages.priority}
                selectedKeys={[form.priority]}
                disallowEmptySelection
                isDisabled={isReadOnly}
                onSelectionChange={(keys) => update('priority', Array.from(keys)[0] as BugFormState['priority'])}
              >
                {priorities.map((entry) => (
                  <SelectItem key={entry.uid}>{priorityMessages[entry.uid]}</SelectItem>
                ))}
              </Select>
              <Select
                size="sm"
                label={messages.assignee}
                placeholder={messages.unassigned}
                selectedKeys={form.assignee_id ? [String(form.assignee_id)] : []}
                isDisabled={isReadOnly}
                onSelectionChange={(keys) => {
                  const key = Array.from(keys)[0];
                  update('assignee_id', key ? Number(key) : null);
                }}
              >
                {memberOptions.map((user) => (
                  <SelectItem key={String(user.id)} textValue={user.name}>
                    <div className="flex items-center gap-2">
                      <UserAvatar size={20} username={user.name} avatarUrl={user.avatar_url} />
                      {user.name}
                    </div>
                  </SelectItem>
                ))}
              </Select>
              <Select
                size="sm"
                label={messages.module}
                placeholder={messages.noModule}
                selectedKeys={form.folder_id ? [String(form.folder_id)] : []}
                isDisabled={isReadOnly}
                onSelectionChange={(keys) => {
                  const key = Array.from(keys)[0];
                  update('folder_id', key ? Number(key) : null);
                }}
              >
                {folderOptions.map(({ folder, depth }) => (
                  <SelectItem key={String(folder.id)} textValue={folder.name}>
                    <span style={{ paddingLeft: `${depth * 12}px` }}>{folder.name}</span>
                  </SelectItem>
                ))}
              </Select>
              <TestCasePicker
                projectId={numericProjectId}
                value={form.test_case_id}
                isDisabled={isReadOnly}
                messages={linkMessages}
                onChange={(testCase) => {
                  update('test_case_id', testCase?.id ?? null);
                  // modul ikut terisi dari test case bila belum dipilih
                  if (testCase && form.folder_id === null) update('folder_id', testCase.folderId);
                }}
              />
              <Input
                size="sm"
                label={messages.environment}
                placeholder={messages.environmentPlaceholder}
                maxLength={255}
                isReadOnly={isReadOnly}
                value={form.environment}
                onValueChange={(value) => update('environment', value)}
              />

              <Divider />
              <Switch
                size="sm"
                isSelected={form.is_public}
                isDisabled={!canManage}
                onValueChange={(value) => update('is_public', value)}
              >
                {messages.showOnPublicPage}
              </Switch>
              <Textarea
                size="sm"
                label={messages.publicSummary}
                description={canManage ? messages.publicSummaryHint : messages.publicManagerOnly}
                minRows={2}
                maxLength={5000}
                isReadOnly={!canManage}
                value={form.public_summary}
                onValueChange={(value) => update('public_summary', value)}
              />

              {bug && (
                <>
                  <Divider />
                  <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-2 text-sm">
                    {(bug.test_case || bug.run_case) && (
                      <>
                        <dt className="text-default-500">{messages.source}</dt>
                        <dd className="space-y-1 min-w-0">
                          {bug.test_case && (
                            <div className="truncate">
                              {messages.testCase}:{' '}
                              {bug.test_case.is_deleted ? (
                                <span>
                                  {bug.test_case.title} {messages.deleted}
                                </span>
                              ) : (
                                <Link
                                  href={`/projects/${projectId}/folders/${bug.test_case.folder_id}/cases/${bug.test_case.id}`}
                                  locale={locale}
                                  className={NextUiLinkClasses}
                                >
                                  {bug.test_case.title}
                                </Link>
                              )}
                            </div>
                          )}
                          {bug.run_case && (
                            <div className="truncate">
                              {messages.testRun}:{' '}
                              {bug.run_case.run.is_deleted ? (
                                <span>
                                  {bug.run_case.run.name} {messages.deleted}
                                </span>
                              ) : (
                                <Link
                                  href={`/projects/${projectId}/runs/${bug.run_case.run.id}/cases/${bug.run_case.id}`}
                                  locale={locale}
                                  className={NextUiLinkClasses}
                                >
                                  {bug.run_case.run.name}
                                </Link>
                              )}
                            </div>
                          )}
                        </dd>
                      </>
                    )}
                    {(bug.linked_run_cases?.length ?? 0) > 0 && (
                      <>
                        <dt className="text-default-500">{linkMessages.linkedRuns}</dt>
                        <dd className="space-y-1 min-w-0">
                          {bug.linked_run_cases?.map((linked) => (
                            <div key={linked.id} className="truncate">
                              {linked.run.is_deleted ? (
                                <span>
                                  {linked.run.name} {messages.deleted}
                                </span>
                              ) : (
                                <Link
                                  href={`/projects/${projectId}/runs/${linked.run.id}/cases/${linked.id}`}
                                  locale={locale}
                                  className={NextUiLinkClasses}
                                >
                                  {linked.run.name}
                                </Link>
                              )}
                              {linked.is_origin && (
                                <span className="text-default-400 text-xs"> · {linkMessages.origin}</span>
                              )}
                            </div>
                          ))}
                        </dd>
                      </>
                    )}
                    <dt className="text-default-500">{messages.reporter}</dt>
                    <dd className="flex items-center gap-2 min-w-0">
                      {bug.reporter ? (
                        <>
                          <UserAvatar size={20} username={bug.reporter.name} avatarUrl={bug.reporter.avatar_url} />
                          <span className="truncate">{bug.reporter.name}</span>
                        </>
                      ) : (
                        '-'
                      )}
                    </dd>
                    <dt className="text-default-500">{messages.createdAt}</dt>
                    <dd>{formatDate(bug.created_at)}</dd>
                    <dt className="text-default-500">{messages.lastUpdate}</dt>
                    <dd>{formatDate(bug.updated_at)}</dd>
                    {bug.resolved_at && (
                      <>
                        <dt className="text-default-500">{messages.resolvedAt}</dt>
                        <dd>{formatDate(bug.resolved_at)}</dd>
                      </>
                    )}
                  </dl>
                </>
              )}
            </CardBody>
          </Card>
          {bug && (
            <BugJiraPanel
              projectId={projectId}
              bugId={bug.id}
              attachmentsCount={bug.attachments?.length ?? 0}
              canReport={canReport}
              canManage={canManage}
              messages={jiraMessages}
            />
          )}
        </div>
      </div>

      <DeleteConfirmDialog
        isOpen={isDeleteOpen}
        onCancel={() => setIsDeleteOpen(false)}
        onConfirm={onDelete}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
