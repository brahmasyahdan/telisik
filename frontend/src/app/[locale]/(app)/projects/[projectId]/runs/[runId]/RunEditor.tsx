'use client';
import { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import {
  Button,
  Input,
  Select,
  SelectItem,
  Tooltip,
  Divider,
  Selection,
  DropdownTrigger,
  Dropdown,
  DropdownMenu,
  DropdownItem,
  addToast,
  Badge,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Spinner,
} from '@heroui/react';
import {
  Save,
  ArrowLeft,
  Bug as BugIcon,
  ChevronDown,
  CopyPlus,
  CopyMinus,
  RotateCw,
  FileDown,
  FileSpreadsheet,
  FileCode,
  FileJson,
  ChevronRight,
  Folder,
  Filter,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { NodeApi, Tree } from 'react-arborist';
import RunProgressChart from './RunPregressDonutChart';
import RunForecast, { type RunForecastMessages } from './RunForecast';
import TestCaseSelector from './TestCaseSelector';
import DeletedRunCases from './DeletedRunCases';
import AssigneePicker from './AssigneePicker';
import TestRunFilter from './TestRunFilter';
import RunCaseStatus from './RunCaseStatus';
import {
  RUN_CASE_UPDATED_EVENT,
  RunCaseFilter,
  RunCaseUpdatedDetail,
  buildRows,
  countActiveFilters,
  addBugCounts,
  deletedCaseRunCases,
  emptyFilter,
  failedWithoutBugs,
  filterRows,
  sameIdSet,
} from './runEditorState';
import BulkFailureBugsDialog from './BulkFailureBugsDialog';
import AsyncButton from '@/components/AsyncButton';
import { createBugsForFailures } from '@/lib/api/bugs';
import {
  assignRunCases,
  bulkRecordResults,
  exportRun,
  fetchRun,
  fetchRunCases,
  fetchRunProgress,
  recordResult,
  syncRunCases,
  updateRun,
} from '@/lib/api/runs';
import { fetchFolders } from '@/lib/api/folders';
import { fetchFolderCases } from '@/lib/api/cases';
import { fetchMembers } from '@/lib/api/projects';
import { isApiError } from '@/lib/api/client';
import { useRouter } from '@/src/i18n/routing';
import { testRunStatus, testRunCaseStatus } from '@/config/selection';
import type { ApiAutoBug, ApiTestCase, ApiTestRun, ApiTestRunCase, RunCaseStatusUid, RunStatusUid } from '@/types/api';
import type { BugLinkMessages } from '@/types/bugLink';
import type { RunCaseRow, RunMessages } from '@/types/run';
import { TreeNodeData } from '@/types/folder';
import { TokenContext } from '@/utils/TokenProvider';
import { useFormGuard } from '@/utils/formGuard';
import { PriorityMessages } from '@/types/priority';
import { RunStatusMessages, TestRunCaseStatusMessages } from '@/types/status';
import { MemberType } from '@/types/user';
import { logError } from '@/utils/errorHandler';
import TreeItem from '@/components/TreeItem';
import RichTextEditor from '@/components/RichTextEditor';
import { buildFolderTree } from '@/utils/buildFolderTree';

type RunForm = {
  name: string;
  description: string;
  status: RunStatusUid;
  due_date: string;
};

const toForm = (run: ApiTestRun): RunForm => ({
  name: run.name,
  description: run.description ?? '',
  status: run.status,
  due_date: run.due_date ? run.due_date.slice(0, 10) : '',
});

type Props = {
  projectId: string;
  runId: string;
  messages: RunMessages;
  runStatusMessages: RunStatusMessages;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  priorityMessages: PriorityMessages;
  linkMessages: BugLinkMessages;
  forecastMessages: RunForecastMessages;
  locale: string;
};

export default function RunEditor({
  projectId,
  runId,
  messages,
  runStatusMessages,
  testRunCaseStatusMessages,
  priorityMessages,
  linkMessages,
  forecastMessages,
  locale,
}: Props) {
  const tokenContext = useContext(TokenContext);
  const { theme } = useTheme();
  const router = useRouter();
  const numericProjectId = Number(projectId);
  const numericRunId = Number(runId);
  const canReport = tokenContext.isProjectReporter(numericProjectId);
  const canManage = tokenContext.isProjectManager(numericProjectId);
  const myUserId = tokenContext.token.user?.id ?? null;

  const [run, setRun] = useState<ApiTestRun | null>(null);
  const [form, setForm] = useState<RunForm>({ name: '', description: '', status: 'new', due_date: '' });
  const [isNameInvalid, setIsNameInvalid] = useState(false);
  const [treeData, setTreeData] = useState<TreeNodeData[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<TreeNodeData | null>(null);
  const [folderCases, setFolderCases] = useState<ApiTestCase[]>([]);
  const [isLoadingCases, setIsLoadingCases] = useState(false);
  const [runCases, setRunCases] = useState<ApiTestRunCase[]>([]);
  const [includedIds, setIncludedIds] = useState<Set<number>>(new Set());
  const [isBulkBugOpen, setIsBulkBugOpen] = useState(false);
  const [members, setMembers] = useState<MemberType[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<Selection>(new Set([]));
  const [filter, setFilter] = useState<RunCaseFilter>(emptyFilter);
  const [showFilter, setShowFilter] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const runCasesByCaseId = useMemo(
    () => new Map(runCases.map((runCase) => [runCase.test_case_id, runCase])),
    [runCases]
  );
  const savedIds = useMemo(() => new Set(runCases.map((runCase) => runCase.test_case_id)), [runCases]);
  const isCasesDirty = !sameIdSet(savedIds, includedIds);
  const isFormDirty = run !== null && JSON.stringify(toForm(run)) !== JSON.stringify(form);
  const isDirty = isCasesDirty || isFormDirty;

  // Tidak perlu peringatan saat membuka detail run case.
  useFormGuard(isDirty, messages.areYouSureLeave, [`/projects/${projectId}/runs/${runId}/cases/\\d+`]);

  const loadRun = useCallback(async () => {
    const data = await fetchRun(numericRunId);
    setRun(data);
    setForm(toForm(data));
  }, [numericRunId]);

  const loadRunCases = useCallback(async () => {
    const res = await fetchRunCases(numericRunId);
    setRunCases(res.data);
    setIncludedIds(new Set(res.data.map((runCase) => runCase.test_case_id)));
  }, [numericRunId]);

  const refreshProgress = useCallback(async () => {
    try {
      const progress = await fetchRunProgress(numericRunId);
      setRun((current) => (current ? { ...current, progress } : current));
    } catch (error: unknown) {
      logError('Error fetching run progress', error);
    }
  }, [numericRunId]);

  const isSignedIn = tokenContext.isSignedIn();
  useEffect(() => {
    if (!isSignedIn) return;

    async function fetchDataEffect() {
      try {
        await Promise.all([loadRun(), loadRunCases()]);
        const tree = buildFolderTree(await fetchFolders(numericProjectId));
        setTreeData(tree);
        setSelectedFolder(tree[0] ?? null);
        setMembers(await fetchMembers(numericProjectId));
      } catch (error: unknown) {
        logError('Error fetching run data', error);
      }
    }

    fetchDataEffect();
  }, [isSignedIn, loadRun, loadRunCases, numericProjectId]);

  useEffect(() => {
    if (!selectedFolder) return;
    let cancelled = false;
    setIsLoadingCases(true);
    fetchFolderCases(Number(selectedFolder.id), { per_page: 500 })
      .then((res) => {
        if (!cancelled) setFolderCases(res.data);
      })
      .catch((error: unknown) => logError('Error fetching folder cases', error))
      .finally(() => {
        if (!cancelled) setIsLoadingCases(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedFolder]);

  // Hasil yang dicatat dari panel detail ikut memperbarui tabel & progres.
  useEffect(() => {
    const onUpdated = (event: Event) => {
      const { runCaseId, status, bugsCount } = (event as CustomEvent<RunCaseUpdatedDetail>).detail;
      setRunCases((current) =>
        current.map((rc) =>
          rc.id === runCaseId ? { ...rc, status: status ?? rc.status, bugs_count: bugsCount ?? rc.bugs_count } : rc
        )
      );
      if (status) refreshProgress();
    };
    window.addEventListener(RUN_CASE_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(RUN_CASE_UPDATED_EVENT, onUpdated);
  }, [refreshProgress]);

  const rows = useMemo(
    () => buildRows(folderCases, runCasesByCaseId, includedIds),
    [folderCases, runCasesByCaseId, includedIds]
  );
  const visibleRows = useMemo(() => filterRows(rows, filter, myUserId), [rows, filter, myUserId]);
  const deletedRunCases = useMemo(() => deletedCaseRunCases(runCases), [runCases]);

  const selectedRows = (): RunCaseRow[] => {
    if (selectedKeys === 'all') return visibleRows;
    const keys = new Set(Array.from(selectedKeys).map(Number));
    return visibleRows.filter((row) => keys.has(row.testCase.id));
  };

  /** Run case tersimpan & masih termasuk — hanya ini yang bisa dieksekusi/di-assign. */
  const persistedRunCase = (row: RunCaseRow) => (row.isIncluded && row.runCase ? row.runCase : null);

  const notifyError = (error: unknown) => {
    logError('Run editor error', error);
    addToast({
      title: 'Error',
      color: 'danger',
      description: isApiError(error) ? error.message : messages.failedToSave,
    });
  };

  const setIncluded = (caseIds: number[], include: boolean) => {
    setIncludedIds((current) => {
      const next = new Set(current);
      caseIds.forEach((id) => (include ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const failuresWithoutBugs = useMemo(() => failedWithoutBugs(runCases, includedIds), [runCases, includedIds]);

  const notifyAutoBugs = (bugs: ApiAutoBug[]) => {
    if (bugs.length === 0) return;
    setRunCases((current) => addBugCounts(current, bugs));
    addToast({
      title: linkMessages.autoBugCreated,
      color: 'warning',
      description: bugs.map((bug) => `#${bug.number} ${bug.title}`).join(', '),
    });
  };

  const onCreateBugsForFailures = async (runCaseIds: number[]) => {
    try {
      const res = await createBugsForFailures(numericRunId, runCaseIds);
      setRunCases((current) => addBugCounts(current, res.data));
      setIsBulkBugOpen(false);
      addToast({ title: 'Success', color: 'success', description: `${res.data.length} ${linkMessages.bugsCreated}` });
    } catch (error: unknown) {
      notifyError(error);
    }
  };

  const applyStatus = async (targets: RunCaseRow[], status: RunCaseStatusUid) => {
    const persisted = targets.map(persistedRunCase).filter((rc): rc is ApiTestRunCase => rc !== null);
    if (persisted.length < targets.length) {
      addToast({ title: 'Info', color: 'warning', description: messages.pleaseSave });
    }
    if (persisted.length === 0) return;

    try {
      const autoBugs =
        persisted.length === 1
          ? (await recordResult(persisted[0].id, { status })).auto_bugs
          : (
              await bulkRecordResults(
                numericRunId,
                persisted.map((rc) => rc.id),
                status
              )
            ).auto_bugs;
      const ids = new Set(persisted.map((rc) => rc.id));
      setRunCases((current) => current.map((rc) => (ids.has(rc.id) ? { ...rc, status } : rc)));
      notifyAutoBugs(autoBugs ?? []);
      await refreshProgress();
      addToast({ title: 'Success', color: 'success', description: messages.resultRecorded });
    } catch (error: unknown) {
      notifyError(error);
    }
  };

  const applyAssignee = async (runCaseIds: number[], userId: number | null) => {
    if (runCaseIds.length === 0) return;
    try {
      await assignRunCases(numericRunId, runCaseIds, userId);
      const assignee = userId ? (members.find((m) => m.user?.id === userId)?.user ?? null) : null;
      const ids = new Set(runCaseIds);
      setRunCases((current) => current.map((rc) => (ids.has(rc.id) ? { ...rc, assignee } : rc)));
    } catch (error: unknown) {
      notifyError(error);
    }
  };

  const onBulkAssign = (userId: number | null) => {
    const ids = selectedRows()
      .map(persistedRunCase)
      .filter((rc): rc is ApiTestRunCase => rc !== null)
      .map((rc) => rc.id);
    applyAssignee(ids, userId);
    // Tunda pengosongan pilihan supaya dropdown sempat menutup sebelum di-unmount.
    setTimeout(() => setSelectedKeys(new Set([])), 0);
  };

  const onSave = async () => {
    if (!form.name.trim()) {
      setIsNameInvalid(true);
      return;
    }
    setIsUpdating(true);
    try {
      if (isFormDirty) {
        const updated = await updateRun(numericRunId, {
          name: form.name.trim(),
          description: form.description || null,
          status: form.status,
          due_date: form.due_date || null,
        });
        setRun(updated);
        setForm(toForm(updated));
      }
      if (isCasesDirty) {
        await syncRunCases(numericRunId, Array.from(includedIds));
        await loadRunCases();
        await refreshProgress();
      }
      addToast({ title: 'Success', color: 'success', description: messages.updatedTestRun });
    } catch (error: unknown) {
      notifyError(error);
    } finally {
      setIsUpdating(false);
    }
  };

  const activeFilterNum = countActiveFilters(filter);
  const hasSelection = selectedKeys === 'all' || selectedKeys.size > 0;

  return (
    <>
      <div className="border-b-1 dark:border-neutral-700 w-full p-3 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex items-center min-w-0">
          <Tooltip content={messages.backToRuns}>
            <AsyncButton
              isIconOnly
              size="sm"
              aria-label={messages.backToRuns}
              className="rounded-full bg-neutral-50 dark:bg-neutral-600"
              onPress={() => router.push(`/projects/${projectId}/runs`, { locale: locale })}
            >
              <ArrowLeft size={16} />
            </AsyncButton>
          </Tooltip>
          <h3 className="font-bold ms-2 truncate">{run?.name}</h3>
        </div>
        <div className="flex items-center gap-2">
          <Popover placement="bottom" isOpen={showFilter} onOpenChange={(open) => setShowFilter(open)}>
            <Badge
              color="danger"
              content={activeFilterNum}
              isInvisible={activeFilterNum === 0}
              shape="circle"
              placement="top-left"
            >
              <PopoverTrigger>
                <Button
                  startContent={<Filter size={16} />}
                  endContent={<ChevronDown size={16} />}
                  size="sm"
                  variant="bordered"
                >
                  {messages.filter}
                </Button>
              </PopoverTrigger>
            </Badge>
            <PopoverContent>
              <TestRunFilter
                messages={messages}
                testRunCaseStatusMessages={testRunCaseStatusMessages}
                activeFilter={filter}
                projectId={projectId}
                members={members}
                onFilterChange={(next) => {
                  setShowFilter(false);
                  setSelectedKeys(new Set([]));
                  setFilter(next);
                }}
              />
            </PopoverContent>
          </Popover>
          {failuresWithoutBugs.length > 0 && (
            <AsyncButton
              variant="flat"
              color="danger"
              size="sm"
              startContent={<BugIcon size={16} />}
              isDisabled={!canReport}
              onPress={() => setIsBulkBugOpen(true)}
            >
              {linkMessages.createBugsForFailures} ({failuresWithoutBugs.length})
            </AsyncButton>
          )}
          <Dropdown placement="bottom-end">
            <DropdownTrigger>
              <Button
                variant="bordered"
                size="sm"
                startContent={<FileDown size={16} />}
                endContent={<ChevronDown size={16} />}
              >
                {messages.export}
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label="Export options">
              <DropdownItem
                key="junit"
                startContent={<FileCode size={16} />}
                onPress={() => exportRun(numericRunId, 'junit').catch(notifyError)}
              >
                JUnit XML
              </DropdownItem>
              <DropdownItem
                key="json"
                startContent={<FileJson size={16} />}
                onPress={() => exportRun(numericRunId, 'json').catch(notifyError)}
              >
                JSON
              </DropdownItem>
              <DropdownItem
                key="csv"
                startContent={<FileSpreadsheet size={16} />}
                onPress={() => exportRun(numericRunId, 'csv').catch(notifyError)}
              >
                CSV
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
          <AsyncButton
            startContent={
              <Badge isInvisible={!isDirty} color="danger" size="sm" content="" shape="circle">
                <Save size={16} />
              </Badge>
            }
            size="sm"
            isDisabled={!canReport || !run}
            color="primary"
            isLoading={isUpdating}
            onPress={onSave}
          >
            {isUpdating ? messages.updating : messages.update}
          </AsyncButton>
        </div>
      </div>

      <div className="container mx-auto max-w-5xl pt-6 px-4 sm:px-6 flex-grow">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="w-full lg:w-80 shrink-0">
            <div className="flex items-center">
              <h4 className="font-bold">{messages.progress}</h4>
              <Tooltip content={messages.refresh}>
                <AsyncButton
                  isIconOnly
                  size="sm"
                  aria-label={messages.refresh}
                  className="rounded-full bg-transparent ms-1"
                  onPress={refreshProgress}
                >
                  <RotateCw size={16} />
                </AsyncButton>
              </Tooltip>
            </div>
            <div className="h-64">
              <RunProgressChart
                progress={run?.progress ?? null}
                testRunCaseStatusMessages={testRunCaseStatusMessages}
                theme={theme}
              />
            </div>
            {run && (
              <p className="text-sm text-default-500">
                {messages.executed}: {run.progress.executed}/{run.progress.total}
                {run.progress.pass_rate !== null && ` · ${messages.passRate}: ${run.progress.pass_rate}%`}
              </p>
            )}
            {run && (
              <RunForecast
                runId={numericRunId}
                refreshKey={`${run.progress.executed}/${run.progress.total}/${run.due_date ?? ''}`}
                locale={locale}
                messages={forecastMessages}
              />
            )}
          </div>
          <div className="flex-grow min-w-0">
            <Input
              size="sm"
              type="text"
              variant="bordered"
              label={messages.title}
              value={form.name}
              isDisabled={!canReport}
              isInvalid={isNameInvalid}
              errorMessage={isNameInvalid ? messages.pleaseEnter : ''}
              maxLength={255}
              onValueChange={(value) => {
                setIsNameInvalid(false);
                setForm({ ...form, name: value });
              }}
            />

            <div className="mt-3">
              {run && (
                <RichTextEditor
                  label={messages.description}
                  value={form.description}
                  isDisabled={!canReport}
                  onChange={(html) => setForm((current) => ({ ...current, description: html }))}
                />
              )}
            </div>

            <div className="flex flex-wrap gap-3 mt-3">
              <Select
                size="sm"
                variant="bordered"
                label={messages.status}
                className="max-w-xs"
                isDisabled={!canReport}
                selectedKeys={[form.status]}
                onSelectionChange={(selection) => {
                  if (selection !== 'all' && selection.size > 0) {
                    setForm({ ...form, status: Array.from(selection)[0] as RunStatusUid });
                  }
                }}
              >
                {testRunStatus.map((status) => (
                  <SelectItem key={status.uid}>{runStatusMessages[status.uid]}</SelectItem>
                ))}
              </Select>
              <Input
                size="sm"
                type="date"
                variant="bordered"
                label={messages.dueDate}
                className="max-w-48"
                isDisabled={!canReport}
                value={form.due_date}
                onValueChange={(value) => setForm({ ...form, due_date: value })}
              />
            </div>
          </div>
        </div>

        <Divider className="my-6" />
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <h6 className="h-8 font-bold flex items-center">{messages.selectTestCase}</h6>
          {hasSelection && (
            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <AssigneePicker
                  isAvatarOnly={false}
                  assigneeUserId={null}
                  members={members}
                  isDisabled={false}
                  unassignedLabel={messages.unassigned}
                  searchPlaceholder={messages.searchAssignee}
                  triggerLabel={messages.assignSelected}
                  onAssign={onBulkAssign}
                />
              )}
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" variant="bordered" isDisabled={!canReport} endContent={<ChevronDown size={16} />}>
                    {messages.setStatus}
                  </Button>
                </DropdownTrigger>
                <DropdownMenu aria-label="bulk status">
                  {testRunCaseStatus.map((status) => (
                    <DropdownItem
                      key={status.uid}
                      startContent={<RunCaseStatus uid={status.uid} />}
                      onPress={() => {
                        applyStatus(selectedRows(), status.uid);
                        setSelectedKeys(new Set([]));
                      }}
                    >
                      {testRunCaseStatusMessages[status.uid]}
                    </DropdownItem>
                  ))}
                </DropdownMenu>
              </Dropdown>
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" isDisabled={!canReport} color="primary" endContent={<ChevronDown size={16} />}>
                    {messages.testCaseSelection}
                  </Button>
                </DropdownTrigger>
                <DropdownMenu aria-label="test case select actions">
                  <DropdownItem
                    key="include"
                    startContent={<CopyPlus size={16} />}
                    onPress={() => {
                      setIncluded(
                        selectedRows().map((row) => row.testCase.id),
                        true
                      );
                      setSelectedKeys(new Set([]));
                    }}
                  >
                    {messages.includeInRun}
                  </DropdownItem>
                  <DropdownItem
                    key="exclude"
                    startContent={<CopyMinus size={16} />}
                    onPress={() => {
                      setIncluded(
                        selectedRows().map((row) => row.testCase.id),
                        false
                      );
                      setSelectedKeys(new Set([]));
                    }}
                  >
                    {messages.excludeFromRun}
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-col md:flex-row rounded-small border-2 dark:border-neutral-700 mb-12">
          <div className="md:w-3/12 border-b-1 md:border-b-0 md:border-r-1 dark:border-neutral-700">
            <Tree
              data={treeData}
              className="w-full"
              indent={16}
              rowHeight={42}
              overscanCount={5}
              paddingTop={20}
              paddingBottom={20}
              padding={20}
              width="100%"
              openByDefault={false}
              disableDrop={true}
              disableDrag={true}
            >
              {({ node, style }: { node: NodeApi<TreeNodeData>; style: React.CSSProperties }) => (
                <TreeItem
                  style={style}
                  isSelected={selectedFolder ? node.data.id === selectedFolder.id : false}
                  onClick={() => {
                    setSelectedKeys(new Set([]));
                    setSelectedFolder(node.data);
                  }}
                  toggleButton={
                    node.data.children && node.data.children.length > 0 ? (
                      <AsyncButton
                        size="sm"
                        className="bg-transparent rounded-full h-6 w-6 min-w-4"
                        isIconOnly
                        onPress={() => node.toggle()}
                      >
                        {node.isOpen ? (
                          <ChevronDown size={20} color="#F7C24E" />
                        ) : (
                          <ChevronRight size={20} color="#F7C24E" />
                        )}
                      </AsyncButton>
                    ) : null
                  }
                  icon={<Folder size={20} color="#F7C24E" fill="#F7C24E" />}
                  label={node.data.name}
                />
              )}
            </Tree>
          </div>
          <div className="md:w-9/12 overflow-x-auto">
            <DeletedRunCases
              projectId={projectId}
              runId={runId}
              locale={locale}
              runCases={deletedRunCases}
              includedIds={includedIds}
              canReport={canReport}
              onIncludeCase={(caseId, include) => setIncluded([caseId], include)}
              messages={messages}
              testRunCaseStatusMessages={testRunCaseStatusMessages}
            />
            {isLoadingCases ? (
              <div className="flex justify-center p-6">
                <Spinner size="sm" />
              </div>
            ) : (
              <TestCaseSelector
                projectId={projectId}
                runId={runId}
                locale={locale}
                rows={visibleRows}
                canReport={canReport}
                canManage={canManage}
                members={members}
                selectedKeys={selectedKeys}
                onSelectionChange={setSelectedKeys}
                onChangeStatus={(row, status) => applyStatus([row], status)}
                onIncludeCase={(caseId, include) => setIncluded([caseId], include)}
                onAssignCase={(runCaseId, userId) => applyAssignee([runCaseId], userId)}
                messages={messages}
                testRunCaseStatusMessages={testRunCaseStatusMessages}
                priorityMessages={priorityMessages}
              />
            )}
          </div>
        </div>
      </div>
      <BulkFailureBugsDialog
        isOpen={isBulkBugOpen}
        runCases={failuresWithoutBugs}
        messages={linkMessages}
        onClose={() => setIsBulkBugOpen(false)}
        onConfirm={onCreateBugsForFailures}
      />
    </>
  );
}
