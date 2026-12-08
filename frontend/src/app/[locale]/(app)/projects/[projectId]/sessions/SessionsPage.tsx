'use client';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Input, Pagination, Select, SelectItem, Switch, addToast } from '@heroui/react';
import { Plus, SearchIcon } from 'lucide-react';
import SessionsTable from './SessionsTable';
import SessionDialog from './SessionDialog';
import type { SessionPageMessages } from './messages';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { createSession, deleteSession, fetchSessions } from '@/lib/api/sessions';
import { fetchMembers } from '@/lib/api/projects';
import { fetchTags } from '@/lib/api/tags';
import { isApiError } from '@/lib/api/client';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import type { ApiProjectMember, ApiSession, ApiTag, SessionStatusUid } from '@/types/api';

type Props = SessionPageMessages & {
  projectId: string;
  locale: string;
};

const PER_PAGE = 25;
const STATUSES: SessionStatusUid[] = ['planned', 'in_progress', 'completed'];

export default function SessionsPage({ projectId, locale, messages, statusMessages }: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const numericProjectId = Number(projectId);
  const currentUserId = context.token.user?.id ?? null;
  const canReport = context.isAdmin() || context.isProjectReporter(numericProjectId);
  const canManage = context.isAdmin() || context.isProjectManager(numericProjectId);

  const [sessions, setSessions] = useState<ApiSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<SessionStatusUid | ''>('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [members, setMembers] = useState<ApiProjectMember[]>([]);
  const [tags, setTags] = useState<ApiTag[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchSessions(numericProjectId, {
        q: query || undefined,
        status: status ? [status] : undefined,
        tester_id: onlyMine && currentUserId ? currentUserId : undefined,
        page,
        per_page: PER_PAGE,
      });
      setSessions(res.data);
      setLastPage(res.meta.last_page);
    } catch (error: unknown) {
      logError('Error fetching sessions', error);
    } finally {
      setIsLoading(false);
    }
  }, [numericProjectId, query, status, onlyMine, currentUserId, page]);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (isSignedIn) load();
  }, [isSignedIn, load]);

  const openDialog = async () => {
    setIsDialogOpen(true);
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

  const onCreate = async (payload: Parameters<typeof createSession>[1]) => {
    try {
      const session = await createSession(numericProjectId, payload);
      setIsDialogOpen(false);
      router.push(`/projects/${projectId}/sessions/${session.id}`, { locale });
    } catch (error: unknown) {
      logError('Error creating session', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : messages.failedToSave,
      });
    }
  };

  const onConfirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteSession(deleteId);
      setDeleteId(null);
      await load();
    } catch (error: unknown) {
      logError('Error deleting session', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  return (
    <div className="container mx-auto max-w-6xl pt-6 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex flex-wrap gap-2 items-center justify-between">
        <h3 className="font-bold">{messages.sessionList}</h3>
        <div className="flex flex-wrap gap-2 items-center">
          <Input
            size="sm"
            variant="bordered"
            className="w-full sm:w-56"
            type="search"
            aria-label={messages.search}
            placeholder={messages.search}
            startContent={<SearchIcon size={16} />}
            value={search}
            onValueChange={setSearch}
          />
          <Select
            size="sm"
            variant="bordered"
            className="w-40"
            aria-label={messages.status}
            placeholder={messages.allStatuses}
            selectedKeys={status ? [status] : []}
            onSelectionChange={(keys) => {
              setStatus((Array.from(keys as Set<string>)[0] as SessionStatusUid | undefined) ?? '');
              setPage(1);
            }}
          >
            {STATUSES.map((uid) => (
              <SelectItem key={uid}>{statusMessages[uid]}</SelectItem>
            ))}
          </Select>
          <Switch
            size="sm"
            isSelected={onlyMine}
            onValueChange={(selected) => {
              setOnlyMine(selected);
              setPage(1);
            }}
          >
            {messages.onlyMine}
          </Switch>
          <AsyncButton
            startContent={<Plus size={16} />}
            size="sm"
            color="primary"
            isDisabled={!canReport}
            onPress={openDialog}
          >
            {messages.newSession}
          </AsyncButton>
        </div>
      </div>

      <SessionsTable
        isLoading={isLoading}
        projectId={projectId}
        locale={locale}
        sessions={sessions}
        canDelete={(session) => canManage || (canReport && session.created_by?.id === currentUserId)}
        onDelete={setDeleteId}
        messages={messages}
        statusMessages={statusMessages}
      />

      {lastPage > 1 && (
        <div className="flex justify-center p-3">
          <Pagination size="sm" total={lastPage} page={page} onChange={setPage} />
        </div>
      )}

      <SessionDialog
        isOpen={isDialogOpen}
        members={members}
        tags={tags}
        currentUserId={currentUserId}
        messages={messages}
        onCancel={() => setIsDialogOpen(false)}
        onSubmit={onCreate}
      />

      <DeleteConfirmDialog
        isOpen={deleteId !== null}
        onCancel={() => setDeleteId(null)}
        onConfirm={onConfirmDelete}
        closeText={messages.cancel}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
