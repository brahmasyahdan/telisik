'use client';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Input, Pagination, Select, SelectItem, addToast } from '@heroui/react';
import { Plus, SearchIcon } from 'lucide-react';
import BugsTable from './BugsTable';
import AsyncButton from '@/components/AsyncButton';
import { deleteBug, fetchBugs } from '@/lib/api/bugs';
import { fetchMembers } from '@/lib/api/projects';
import { bugSeverities, bugStatuses } from '@/config/selection';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import { useRouter } from '@/src/i18n/routing';
import type { ApiBug, ApiBugQuery, ApiProjectMember, BugSeverityUid, BugStatusUid } from '@/types/api';
import type { BugsMessages, BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { PriorityMessages } from '@/types/priority';

type Props = {
  projectId: string;
  locale: string;
  messages: BugsMessages;
  severityMessages: BugSeverityMessages;
  statusMessages: BugStatusMessages;
  priorityMessages: PriorityMessages;
};

const PER_PAGE = 25;
type StatusFilter = 'active' | 'all' | BugStatusUid;
type AssigneeFilter = 'all' | 'none' | string;
type SortFilter = NonNullable<ApiBugQuery['sort']>;

export default function BugsPage({
  projectId,
  locale,
  messages,
  severityMessages,
  statusMessages,
  priorityMessages,
}: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const numericProjectId = Number(projectId);
  const canReport = context.isAdmin() || context.isProjectReporter(numericProjectId);
  const canManage = context.isAdmin() || context.isProjectManager(numericProjectId);
  const userId = context.token.user?.id;

  const [bugs, setBugs] = useState<ApiBug[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [members, setMembers] = useState<ApiProjectMember[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [severities, setSeverities] = useState<BugSeverityUid[]>([]);
  const [assignee, setAssignee] = useState<AssigneeFilter>('all');
  const [sort, setSort] = useState<SortFilter>('-number');
  const [deleteBugId, setDeleteBugId] = useState<number | null>(null);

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
      const res = await fetchBugs(numericProjectId, {
        q: query || undefined,
        status: status === 'all' ? undefined : [status],
        severity: severities.length > 0 ? severities : undefined,
        assignee_id: assignee === 'all' ? undefined : assignee === 'none' ? 0 : Number(assignee),
        sort,
        page,
        per_page: PER_PAGE,
      });
      setBugs(res.data);
      setLastPage(res.meta.last_page);
      setTotal(res.meta.total);
    } catch (error: unknown) {
      logError('Error fetching bugs', error);
    } finally {
      setIsLoading(false);
    }
  }, [numericProjectId, query, status, severities, assignee, sort, page]);

  const isSignedIn = context.isSignedIn();
  useEffect(() => {
    if (isSignedIn) load();
  }, [isSignedIn, load]);

  useEffect(() => {
    if (!isSignedIn) return;
    fetchMembers(numericProjectId)
      .then(setMembers)
      .catch((error: unknown) => logError('Error fetching members', error));
  }, [isSignedIn, numericProjectId]);

  const resetPage = <T,>(setter: (value: T) => void) => {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  };

  const onConfirmDelete = async () => {
    if (!deleteBugId) return;
    try {
      await deleteBug(deleteBugId);
      setDeleteBugId(null);
      await load();
    } catch (error: unknown) {
      logError('Error deleting bug', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  const statusOptions: { key: StatusFilter; label: string }[] = [
    { key: 'active', label: messages.active },
    { key: 'all', label: messages.allStatuses },
    ...bugStatuses.map((entry) => ({ key: entry.uid, label: statusMessages[entry.uid] })),
  ];
  const assigneeOptions = [
    { key: 'all', label: messages.allAssignees },
    { key: 'none', label: messages.unassigned },
    ...members.flatMap((m) => (m.user ? [{ key: String(m.user.id), label: m.user.name }] : [])),
  ];
  const sortOptions: { key: SortFilter; label: string }[] = [
    { key: '-number', label: messages.sortNewest },
    { key: '-updated_at', label: messages.sortUpdated },
    { key: 'severity', label: messages.sortSeverity },
    { key: 'priority', label: messages.sortPriority },
  ];

  return (
    <div className="container mx-auto max-w-6xl pt-6 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex flex-wrap gap-2 items-center justify-between">
        <h3 className="font-bold">
          {messages.bugList} <span className="text-default-400 font-normal">({total})</span>
        </h3>
        <AsyncButton
          startContent={<Plus size={16} />}
          size="sm"
          color="primary"
          isDisabled={!canReport}
          onPress={() => router.push(`/projects/${projectId}/bugs/new`, { locale })}
        >
          {messages.newBug}
        </AsyncButton>
      </div>

      <div className="w-full px-3 pb-3 grid grid-cols-2 md:grid-cols-5 gap-2">
        <Input
          size="sm"
          variant="bordered"
          className="col-span-2 md:col-span-1"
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
          aria-label={messages.status}
          selectedKeys={[status]}
          disallowEmptySelection
          onSelectionChange={(keys) => resetPage(setStatus)(Array.from(keys)[0] as StatusFilter)}
        >
          {statusOptions.map((option) => (
            <SelectItem key={option.key}>{option.label}</SelectItem>
          ))}
        </Select>
        <Select
          size="sm"
          variant="bordered"
          aria-label={messages.severity}
          placeholder={messages.allSeverities}
          selectionMode="multiple"
          selectedKeys={severities}
          onSelectionChange={(keys) => resetPage(setSeverities)(Array.from(keys) as BugSeverityUid[])}
        >
          {bugSeverities.map((entry) => (
            <SelectItem key={entry.uid}>{severityMessages[entry.uid]}</SelectItem>
          ))}
        </Select>
        <Select
          size="sm"
          variant="bordered"
          aria-label={messages.assignee}
          selectedKeys={[assignee]}
          disallowEmptySelection
          onSelectionChange={(keys) => resetPage(setAssignee)(String(Array.from(keys)[0]))}
        >
          {assigneeOptions.map((option) => (
            <SelectItem key={option.key}>{option.label}</SelectItem>
          ))}
        </Select>
        <Select
          size="sm"
          variant="bordered"
          aria-label={messages.sort}
          selectedKeys={[sort]}
          disallowEmptySelection
          onSelectionChange={(keys) => resetPage(setSort)(Array.from(keys)[0] as SortFilter)}
        >
          {sortOptions.map((option) => (
            <SelectItem key={option.key}>{option.label}</SelectItem>
          ))}
        </Select>
      </div>

      <BugsTable
        isLoading={isLoading}
        projectId={projectId}
        locale={locale}
        bugs={bugs}
        canDelete={(bug) => canManage || (canReport && bug.reporter?.id === userId)}
        onDeleteBug={setDeleteBugId}
        messages={messages}
        severityMessages={severityMessages}
        statusMessages={statusMessages}
        priorityMessages={priorityMessages}
      />

      {lastPage > 1 && (
        <div className="flex justify-center p-3">
          <Pagination size="sm" total={lastPage} page={page} onChange={setPage} />
        </div>
      )}

      <DeleteConfirmDialog
        isOpen={deleteBugId !== null}
        onCancel={() => setDeleteBugId(null)}
        onConfirm={onConfirmDelete}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
