'use client';
import { useEffect, useState, useContext, useCallback } from 'react';
import { Input, Pagination, addToast } from '@heroui/react';
import { Plus, SearchIcon } from 'lucide-react';
import RunsTable from './RunsTable';
import RunDialog from './RunDialog';
import AsyncButton from '@/components/AsyncButton';
import { fetchRuns, createRun, deleteRun } from '@/lib/api/runs';
import type { ApiTestRun } from '@/types/api';
import type { RunsMessages } from '@/types/run';
import type { RunStatusMessages, TestRunCaseStatusMessages } from '@/types/status';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { TokenContext } from '@/utils/TokenProvider';
import { LocaleCodeType } from '@/types/locale';
import { logError } from '@/utils/errorHandler';
import { useRouter } from '@/src/i18n/routing';

type Props = {
  projectId: string;
  locale: LocaleCodeType;
  messages: RunsMessages;
  runStatusMessages: RunStatusMessages;
  runCaseStatusMessages: TestRunCaseStatusMessages;
};

const PER_PAGE = 25;

export default function RunsPage({ projectId, locale, messages, runStatusMessages, runCaseStatusMessages }: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const numericProjectId = Number(projectId);
  const canReport = context.isProjectReporter(numericProjectId);
  const [runs, setRuns] = useState<ApiTestRun[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [isRunDialogOpen, setIsRunDialogOpen] = useState(false);
  const [deleteRunId, setDeleteRunId] = useState<number | null>(null);

  // Debounce pencarian supaya tidak memanggil API di setiap ketikan.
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
      const res = await fetchRuns(numericProjectId, { q: query || undefined, page, per_page: PER_PAGE });
      setRuns(res.data);
      setLastPage(res.meta.last_page);
    } catch (error: unknown) {
      logError('Error fetching runs', error);
    } finally {
      setIsLoading(false);
    }
  }, [numericProjectId, query, page]);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (isSignedIn) load();
  }, [isSignedIn, load]);

  const onCreate = async (name: string, description: string) => {
    try {
      const run = await createRun(numericProjectId, { name, description: description || null });
      setIsRunDialogOpen(false);
      router.push(`/projects/${projectId}/runs/${run.id}`, { locale });
    } catch (error: unknown) {
      logError('Error creating run', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  const onConfirmDelete = async () => {
    if (!deleteRunId) return;
    try {
      await deleteRun(deleteRunId);
      setDeleteRunId(null);
      await load();
    } catch (error: unknown) {
      logError('Error deleting run', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  return (
    <div className="container mx-auto max-w-5xl pt-6 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex flex-wrap gap-2 items-center justify-between">
        <h3 className="font-bold">{messages.runList}</h3>
        <div className="flex gap-2 items-center">
          <Input
            size="sm"
            variant="bordered"
            className="w-56"
            type="search"
            aria-label={messages.search}
            placeholder={messages.search}
            startContent={<SearchIcon size={16} />}
            value={search}
            onValueChange={setSearch}
          />
          <AsyncButton
            startContent={<Plus size={16} />}
            size="sm"
            isDisabled={!canReport}
            color="primary"
            onPress={() => setIsRunDialogOpen(true)}
          >
            {messages.newRun}
          </AsyncButton>
        </div>
      </div>

      <RunsTable
        isLoading={isLoading}
        projectId={projectId}
        isDisabled={!canReport}
        runs={runs}
        onDeleteRun={setDeleteRunId}
        messages={messages}
        runStatusMessages={runStatusMessages}
        runCaseStatusMessages={runCaseStatusMessages}
        locale={locale}
      />

      {lastPage > 1 && (
        <div className="flex justify-center p-3">
          <Pagination size="sm" total={lastPage} page={page} onChange={setPage} />
        </div>
      )}

      <RunDialog
        isOpen={isRunDialogOpen}
        onCancel={() => setIsRunDialogOpen(false)}
        onSubmit={onCreate}
        messages={messages}
      />

      <DeleteConfirmDialog
        isOpen={deleteRunId !== null}
        onCancel={() => setDeleteRunId(null)}
        onConfirm={onConfirmDelete}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
