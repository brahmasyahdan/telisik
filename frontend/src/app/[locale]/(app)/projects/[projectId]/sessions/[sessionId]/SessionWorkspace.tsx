'use client';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Spinner, Tab, Tabs, addToast } from '@heroui/react';
import { ArrowLeft, Pencil, Trash } from 'lucide-react';
import { SessionStatusChip } from '../SessionChips';
import SessionDialog from '../SessionDialog';
import type { SessionPageMessages } from '../messages';
import { digestEntries, mergeEntries, type TimerAction } from '../sessionState';
import SessionTimerCard from './SessionTimerCard';
import EntryComposer from './EntryComposer';
import EntryItem from './EntryItem';
import ConvertToCaseDialog from './ConvertToCaseDialog';
import { SessionInfoCard, SessionSummaryCard } from './SessionSideCards';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import type { PendingAttachmentsMessages } from '@/components/PendingAttachments';
import {
  changeSessionTimer,
  convertEntryToTestCase,
  createSessionEntry,
  deleteSession,
  deleteSessionEntry,
  fetchSession,
  fetchSessionEntries,
  updateSession,
  updateSessionEntry,
  uploadSessionEntryAttachments,
} from '@/lib/api/sessions';
import { fetchMembers } from '@/lib/api/projects';
import { fetchTags } from '@/lib/api/tags';
import { fetchFolders } from '@/lib/api/folders';
import { isApiError } from '@/lib/api/client';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import {
  SESSION_ENTRY_TYPES,
  type ApiConvertToCaseInput,
  type ApiFolder,
  type ApiProjectMember,
  type ApiSession,
  type ApiSessionEntry,
  type ApiTag,
  type SessionEntryTypeUid,
} from '@/types/api';

type Props = SessionPageMessages & {
  projectId: string;
  sessionId: string;
  locale: string;
};

/** Selang polling perubahan dari tester lain. */
const POLL_MS = 5000;
/** Setiap N polling, muat ulang semua catatan (menangkap perubahan yang tidak menyentuh catatan, mis. bug dihapus). */
const FULL_RELOAD_EVERY = 12;

export default function SessionWorkspace({
  projectId,
  sessionId,
  locale,
  messages,
  statusMessages,
  entryTypeMessages,
  bugStatusMessages,
  priorityMessages,
  attachmentMessages,
}: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const numericProjectId = Number(projectId);
  const numericSessionId = Number(sessionId);
  const currentUserId = context.token.user?.id ?? null;
  const canReport = context.isAdmin() || context.isProjectReporter(numericProjectId);
  const canDesign = context.isAdmin() || context.isProjectDeveloper(numericProjectId);
  const canManage = context.isAdmin() || context.isProjectManager(numericProjectId);

  const [session, setSession] = useState<ApiSession | null>(null);
  const [receivedAt, setReceivedAt] = useState(() => Date.now());
  const [entries, setEntries] = useState<ApiSessionEntry[]>([]);
  const [typeFilter, setTypeFilter] = useState<SessionEntryTypeUid | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [members, setMembers] = useState<ApiProjectMember[]>([]);
  const [tags, setTags] = useState<ApiTag[]>([]);
  const [folders, setFolders] = useState<ApiFolder[]>([]);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<ApiSessionEntry | null>(null);
  const [entryToConvert, setEntryToConvert] = useState<ApiSessionEntry | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  const serverTime = useRef<string | null>(null);
  const pollCount = useRef(0);
  const isPolling = useRef(false);

  const applySession = (loaded: ApiSession) => {
    setSession(loaded);
    setReceivedAt(Date.now());
  };
  const applyEntries = (changes: ApiSessionEntry[]) => setEntries((current) => mergeEntries(current, changes));

  const loadAll = useCallback(async () => {
    const [loadedSession, loadedEntries] = await Promise.all([
      fetchSession(numericSessionId),
      fetchSessionEntries(numericSessionId),
    ]);
    applySession(loadedSession);
    setEntries(mergeEntries([], loadedEntries.data));
    serverTime.current = loadedEntries.meta.server_time;
  }, [numericSessionId]);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (!isSignedIn) return;
    setIsLoading(true);
    loadAll()
      .then(() => setIsNotFound(false))
      .catch((error: unknown) => {
        logError('Error loading session', error);
        setIsNotFound(true);
      })
      .finally(() => setIsLoading(false));
  }, [isSignedIn, loadAll]);

  // Polling: status/timer sesi dan catatan yang berubah sejak polling terakhir.
  useEffect(() => {
    if (!isSignedIn || isNotFound) return;
    const timer = setInterval(async () => {
      if (document.hidden || isPolling.current || !serverTime.current) return;
      isPolling.current = true;
      try {
        pollCount.current += 1;
        if (pollCount.current % FULL_RELOAD_EVERY === 0) {
          await loadAll();
          return;
        }
        const [loadedSession, changes] = await Promise.all([
          fetchSession(numericSessionId),
          fetchSessionEntries(numericSessionId, serverTime.current),
        ]);
        applySession(loadedSession);
        setEntries((current) => mergeEntries(current, changes.data));
        serverTime.current = changes.meta.server_time;
      } catch (error: unknown) {
        logError('Error polling session', error);
      } finally {
        isPolling.current = false;
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [isSignedIn, isNotFound, numericSessionId, loadAll]);

  const showError = (error: unknown) =>
    addToast({
      title: 'Error',
      color: 'danger',
      description: isApiError(error) ? error.message : messages.failedToSave,
    });

  const onTimer = async (action: TimerAction) => {
    const apiAction = action === 'resume' || action === 'reopen' ? 'start' : action;
    try {
      applySession(await changeSessionTimer(numericSessionId, apiAction));
    } catch (error: unknown) {
      logError('Error changing session timer', error);
      showError(error);
    }
  };

  /** Catatan dibuat dulu, lalu lampiran diunggah satu per satu (satu file gagal tidak menggagalkan lainnya). */
  const onAddEntry = async (type: SessionEntryTypeUid, body: string, files: File[]) => {
    let entry: ApiSessionEntry;
    try {
      entry = await createSessionEntry(numericSessionId, { type, body });
    } catch (error: unknown) {
      logError('Error creating session entry', error);
      showError(error);
      return false;
    }
    applyEntries([entry]);

    const failed: string[] = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      setUploadProgress(`${messages.uploadingAttachments} (${index + 1}/${files.length})`);
      try {
        const uploaded = await uploadSessionEntryAttachments(entry.id, [file]);
        entry = { ...entry, attachments: [...uploaded, ...entry.attachments] };
        applyEntries([entry]);
      } catch (error: unknown) {
        logError('Error uploading session entry attachment', error);
        failed.push(file.name);
      }
    }
    setUploadProgress(null);
    if (failed.length > 0) {
      addToast({ title: messages.attachmentsFailed, color: 'warning', description: failed.join(', ') });
    }
    return true;
  };

  const onSaveEntry = async (entry: ApiSessionEntry, type: SessionEntryTypeUid, body: string) => {
    try {
      applyEntries([await updateSessionEntry(entry.id, { type, body })]);
      return true;
    } catch (error: unknown) {
      logError('Error updating session entry', error);
      showError(error);
      return false;
    }
  };

  const onConfirmDeleteEntry = async () => {
    if (!entryToDelete) return;
    try {
      await deleteSessionEntry(entryToDelete.id);
      setEntries((current) => current.filter((entry) => entry.id !== entryToDelete.id));
      setEntryToDelete(null);
    } catch (error: unknown) {
      logError('Error deleting session entry', error);
      showError(error);
    }
  };

  const openConvertDialog = async (entry: ApiSessionEntry) => {
    setEntryToConvert(entry);
    if (folders.length > 0) return;
    try {
      setFolders(await fetchFolders(numericProjectId));
    } catch (error: unknown) {
      logError('Error loading folders', error);
    }
  };

  const onConvert = async (entry: ApiSessionEntry, payload: ApiConvertToCaseInput) => {
    try {
      applyEntries([await convertEntryToTestCase(entry.id, payload)]);
      setEntryToConvert(null);
      addToast({ title: 'Success', color: 'success', description: messages.caseCreated });
    } catch (error: unknown) {
      logError('Error converting entry to test case', error);
      showError(error);
    }
  };

  const openEditDialog = async () => {
    setIsEditOpen(true);
    try {
      const [loadedMembers, loadedTags] = await Promise.all([
        fetchMembers(numericProjectId),
        fetchTags(numericProjectId),
      ]);
      setMembers(loadedMembers);
      setTags(loadedTags);
    } catch (error: unknown) {
      logError('Error loading session form data', error);
    }
  };

  const onEditSession = async (payload: Parameters<typeof updateSession>[1]) => {
    try {
      applySession(await updateSession(numericSessionId, payload));
      setIsEditOpen(false);
      addToast({ title: 'Success', color: 'success', description: messages.saved });
    } catch (error: unknown) {
      logError('Error updating session', error);
      showError(error);
    }
  };

  const onDeleteSession = async () => {
    try {
      await deleteSession(numericSessionId);
      router.push(`/projects/${projectId}/sessions`, { locale });
    } catch (error: unknown) {
      logError('Error deleting session', error);
      showError(error);
    }
  };

  const digest = useMemo(() => digestEntries(entries), [entries]);
  const visibleEntries = typeFilter === 'all' ? entries : entries.filter((entry) => entry.type === typeFilter);
  const pendingMessages: PendingAttachmentsMessages = {
    attachments: messages.attachments,
    attachmentsHint: messages.attachmentsHint,
    clickToUpload: attachmentMessages.clickToUpload,
    orDragAndDrop: attachmentMessages.orDragAndDrop,
    maxFileSize: attachmentMessages.maxFileSize,
    removeFile: messages.removeFile,
    fileTooLarge: messages.fileTooLarge,
    fileTypeNotAllowed: messages.fileTypeNotAllowed,
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-10">
        <Spinner size="sm" />
      </div>
    );
  }
  if (isNotFound || !session) {
    return (
      <div className="container mx-auto max-w-3xl p-6">
        <Alert color="warning" title={messages.notFound} />
      </div>
    );
  }

  const canDeleteSession = canManage || (canReport && session.created_by?.id === currentUserId);
  const isInProgress = session.status === 'in_progress';

  return (
    <div className="container mx-auto max-w-6xl pt-6 px-4 sm:px-6 pb-16 flex-grow">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex min-w-0 items-center gap-2">
          <AsyncButton
            isIconOnly
            size="sm"
            variant="light"
            aria-label={messages.backToList}
            onPress={() => router.push(`/projects/${projectId}/sessions`, { locale })}
          >
            <ArrowLeft size={16} />
          </AsyncButton>
          <h3 className="truncate font-bold">{session.title}</h3>
          <SessionStatusChip status={session.status} messages={statusMessages} />
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="flat"
            startContent={<Pencil size={16} />}
            isDisabled={!canReport}
            onPress={openEditDialog}
          >
            {messages.edit}
          </Button>
          <Button
            size="sm"
            color="danger"
            variant="flat"
            startContent={<Trash size={16} />}
            isDisabled={!canDeleteSession}
            onPress={() => setIsDeleteOpen(true)}
          >
            {messages.delete}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <SessionTimerCard
            session={session}
            receivedAt={receivedAt}
            canControl={canReport}
            onAction={onTimer}
            messages={messages}
          />

          {isInProgress && canReport && (
            <EntryComposer
              isDisabled={uploadProgress !== null}
              onSubmit={onAddEntry}
              messages={messages}
              entryTypeMessages={entryTypeMessages}
              attachmentMessages={pendingMessages}
            />
          )}
          {uploadProgress && <p className="text-xs text-default-500">{uploadProgress}</p>}
          {session.status === 'planned' && <Alert color="primary" variant="faded" title={messages.startToAddNotes} />}
          {session.status === 'completed' && <Alert color="success" variant="faded" title={messages.completedHint} />}

          <section aria-label={messages.timeline} className="space-y-2">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold">
                {messages.timeline} ({entries.length})
              </h4>
              <Tabs
                classNames={{ base: 'max-w-full overflow-x-auto' }}
                size="sm"
                variant="light"
                aria-label={messages.noteType}
                selectedKey={typeFilter}
                onSelectionChange={(key) => setTypeFilter(key as SessionEntryTypeUid | 'all')}
              >
                <Tab key="all" title={messages.allTypes} />
                {SESSION_ENTRY_TYPES.map((uid) => (
                  <Tab key={uid} title={`${entryTypeMessages[uid]} (${digest.counts[uid]})`} />
                ))}
              </Tabs>
            </div>
            <p className="text-xs text-default-400">{messages.liveHint}</p>
            {visibleEntries.length === 0 ? (
              <p className="py-6 text-center text-sm text-default-500">{messages.noEntries}</p>
            ) : (
              <ol className="divide-y divide-divider">
                {visibleEntries.map((entry) => (
                  <EntryItem
                    key={entry.id}
                    entry={entry}
                    projectId={projectId}
                    locale={locale}
                    canEdit={canDesign || (canReport && entry.author?.id === currentUserId)}
                    canCreateBug={canReport}
                    canCreateCase={canDesign}
                    onSave={onSaveEntry}
                    onDelete={setEntryToDelete}
                    onCreateBug={(item) =>
                      router.push(`/projects/${projectId}/bugs/new?sessionEntryId=${item.id}`, { locale })
                    }
                    onCreateCase={openConvertDialog}
                    messages={messages}
                    entryTypeMessages={entryTypeMessages}
                    bugStatusMessages={bugStatusMessages}
                  />
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <SessionInfoCard session={session} messages={messages} />
          <SessionSummaryCard
            session={session}
            digest={digest}
            projectId={projectId}
            locale={locale}
            messages={messages}
            entryTypeMessages={entryTypeMessages}
            bugStatusMessages={bugStatusMessages}
          />
        </div>
      </div>

      <SessionDialog
        isOpen={isEditOpen}
        session={session}
        members={members}
        tags={tags}
        currentUserId={currentUserId}
        messages={messages}
        onCancel={() => setIsEditOpen(false)}
        onSubmit={onEditSession}
      />
      <ConvertToCaseDialog
        entry={entryToConvert}
        folders={folders}
        messages={messages}
        priorityMessages={priorityMessages}
        onCancel={() => setEntryToConvert(null)}
        onSubmit={onConvert}
      />
      <DeleteConfirmDialog
        isOpen={entryToDelete !== null}
        onCancel={() => setEntryToDelete(null)}
        onConfirm={onConfirmDeleteEntry}
        closeText={messages.cancel}
        confirmText={messages.deleteEntryConfirm}
        deleteText={messages.delete}
      />
      <DeleteConfirmDialog
        isOpen={isDeleteOpen}
        onCancel={() => setIsDeleteOpen(false)}
        onConfirm={onDeleteSession}
        closeText={messages.cancel}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
