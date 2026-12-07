'use client';
import { useState, useEffect, useContext, useCallback } from 'react';
import { addToast } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import TestCaseTable from './TestCaseTable';
import CaseDialog from './CaseDialog';
import CaseMoveDialog from './CaseMoveDialog';
import CaseImportDialog from './CaseImportDialog';
import { startNavigationProgress } from '@/utils/navigationProgress';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import PageLoading from '@/components/PageLoading';
import { TokenContext } from '@/utils/TokenProvider';
import { bulkCases, createCase, duplicateCase, exportCases, fetchFolderCases } from '@/lib/api/cases';
import { CaseType, CasesMessages } from '@/types/case';
import { PriorityMessages, PriorityUidType } from '@/types/priority';
import { TestTypeMessages, TestTypeUidType } from '@/types/testType';
import { LocaleCodeType } from '@/types/locale';
import { logError } from '@/utils/errorHandler';
import { parseQueryParam } from '@/utils/parseQueryParam';
import { onMoveEvent } from '@/utils/testCaseMoveEvent';
import { priorities, testTypes } from '@/config/selection';

type Props = {
  projectId: string;
  folderId: string;
  messages: CasesMessages;
  priorityMessages: PriorityMessages;
  testTypeMessages: TestTypeMessages;
  locale: LocaleCodeType;
};

/** Ambil nilai enum yang valid dari query string "a,b,c". */
function parseUidParam<T extends string>(param: string | null, allowed: readonly { uid: T }[]): T[] {
  if (!param) return [];
  const uids = allowed.map((entry) => entry.uid);
  return param.split(',').filter((value): value is T => uids.includes(value as T));
}

export default function CasesPane({
  projectId,
  folderId,
  messages,
  priorityMessages,
  testTypeMessages,
  locale,
}: Props) {
  const [cases, setCases] = useState<CaseType[]>([]);
  // Hanya muatan pertama yang menampilkan spinner; perubahan filter mempertahankan daftar lama.
  const [isLoading, setIsLoading] = useState(true);
  const [isCaseDialogOpen, setIsCaseDialogOpen] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<PriorityUidType[]>([]);
  const [typeFilter, setTypeFilter] = useState<TestTypeUidType[]>([]);
  const [tagFilter, setTagFilter] = useState<number[]>([]);
  const [isDeleteConfirmDialogOpen, setIsDeleteConfirmDialogOpen] = useState(false);
  const [deleteCaseIds, setDeleteCaseIds] = useState<number[]>([]);

  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDeveloper = context.isProjectDeveloper(Number(projectId));

  const updateUrlParams = (updates: {
    search?: string;
    priority?: PriorityUidType[];
    type?: TestTypeUidType[];
    tag?: number[];
  }) => {
    const currentParams = new URLSearchParams(searchParams.toString());
    const setOrDelete = (key: string, value: string) =>
      value ? currentParams.set(key, value) : currentParams.delete(key);

    setOrDelete('search', updates.search ?? '');
    setOrDelete('priority', (updates.priority ?? []).join(','));
    setOrDelete('type', (updates.type ?? []).join(','));
    setOrDelete('tag', (updates.tag ?? []).join(','));

    const target = `${window.location.pathname}?${currentParams.toString()}`;
    startNavigationProgress(target);
    router.push(target, { scroll: false });
  };

  const refreshCases = useCallback(async () => {
    if (!isSignedIn) return;

    const searchParam = searchParams.get('search') || '';
    const priorityParam = parseUidParam(searchParams.get('priority'), priorities);
    const typeParam = parseUidParam(searchParams.get('type'), testTypes);
    const tagParam = parseQueryParam(searchParams.get('tag'));

    setSearchFilter(searchParam);
    setPriorityFilter(priorityParam);
    setTypeFilter(typeParam);
    setTagFilter(tagParam);

    try {
      const res = await fetchFolderCases(Number(folderId), {
        q: searchParam || undefined,
        priority: priorityParam,
        type: typeParam,
        tag_ids: tagParam,
        per_page: 500,
      });
      setCases(res.data);
    } catch (error: unknown) {
      logError('Error fetching cases:', error);
    } finally {
      setIsLoading(false);
    }
  }, [isSignedIn, folderId, searchParams]);

  useEffect(() => {
    refreshCases();
  }, [refreshCases]);

  const closeDialog = () => setIsCaseDialogOpen(false);

  const onSubmit = async (title: string, description: string, createMore: boolean) => {
    try {
      const newCase = await createCase(Number(folderId), {
        title,
        description: description ? `<p>${escapeHtml(description)}</p>` : null,
      });
      setCases((prev) => [...prev, newCase]);
      if (!createMore) {
        closeDialog();
      }
    } catch (error: unknown) {
      logError('Error creating case:', error);
      addToast({ title: 'Error', color: 'danger', description: String((error as Error).message) });
    }
  };

  const closeDeleteConfirmDialog = () => {
    setIsDeleteConfirmDialogOpen(false);
    setDeleteCaseIds([]);
  };

  const onDeleteCase = (deleteCaseId: number) => {
    setDeleteCaseIds([deleteCaseId]);
    setIsDeleteConfirmDialogOpen(true);
  };

  const onDeleteCases = (ids: number[]) => {
    setDeleteCaseIds(ids);
    setIsDeleteConfirmDialogOpen(true);
  };

  const onConfirm = async () => {
    if (deleteCaseIds.length === 0) return;
    try {
      await bulkCases(Number(projectId), 'delete', deleteCaseIds);
      setCases(cases.filter((entry) => !deleteCaseIds.includes(entry.id)));
      addToast({ title: 'Success', color: 'success', description: messages.casesDeleted });
    } catch (error: unknown) {
      logError('Error deleting cases:', error);
    } finally {
      closeDeleteConfirmDialog();
    }
  };

  const onDuplicateCase = async (caseId: number) => {
    try {
      const copy = await duplicateCase(caseId);
      setCases((prev) => [...prev, copy]);
      addToast({ title: 'Success', color: 'success', description: messages.caseDuplicated });
    } catch (error: unknown) {
      logError('Error duplicating case:', error);
    }
  };

  const onExportCases = async (type: string) => {
    try {
      await exportCases(Number(folderId), type === 'json' ? 'json' : 'csv');
    } catch (error: unknown) {
      logError('Error exporting cases:', error);
    }
  };

  const handleFilterChange = (
    search: string,
    selectedPriorities: PriorityUidType[],
    types: TestTypeUidType[],
    tag: number[]
  ) => {
    setSearchFilter(search);
    setPriorityFilter(selectedPriorities);
    setTypeFilter(types);
    setTagFilter(tag);
    updateUrlParams({ search, priority: selectedPriorities, type: types, tag });
  };

  // **************************************************************************
  // Move/Clone cases (drag & drop ke folder)
  // **************************************************************************
  const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false);
  const [selectedCaseIds, setSelectedCaseIds] = useState<number[]>([]);
  const [targetFolderId, setTargetFolderId] = useState<number | undefined>(undefined);
  const openMoveDialog = useCallback((caseIds: number[], folderId?: number) => {
    setSelectedCaseIds(caseIds);
    setTargetFolderId(folderId);
    setIsMoveDialogOpen(true);
  }, []);

  useEffect(() => {
    const unsubscribe = onMoveEvent(async (e) => {
      const { testCaseIds, targetFolderId } = e.detail;
      openMoveDialog(testCaseIds, targetFolderId);
    });
    return unsubscribe;
  }, [openMoveDialog]);

  // **************************************************************************
  // Import cases
  // **************************************************************************
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const handleImport = (imported: number) => {
    refreshCases();
    setIsImportDialogOpen(false);
    addToast({ title: 'Success', color: 'success', description: `${messages.casesImported}: ${imported}` });
  };

  if (isLoading) {
    return <PageLoading />;
  }

  return (
    <>
      <TestCaseTable
        projectId={projectId}
        isDisabled={!isDeveloper}
        cases={cases}
        onCreateCase={() => setIsCaseDialogOpen(true)}
        onDeleteCase={onDeleteCase}
        onDeleteCases={onDeleteCases}
        onDuplicateCase={onDuplicateCase}
        onShowImportDialog={() => setIsImportDialogOpen(true)}
        onExportCases={onExportCases}
        onFilterChange={handleFilterChange}
        activeSearchFilter={searchFilter}
        activePriorityFilters={priorityFilter}
        activeTypeFilters={typeFilter}
        activeTagFilters={tagFilter}
        messages={messages}
        priorityMessages={priorityMessages}
        testTypeMessages={testTypeMessages}
        locale={locale}
      />

      <CaseDialog isOpen={isCaseDialogOpen} onCancel={closeDialog} onSubmit={onSubmit} messages={messages} />

      <CaseMoveDialog
        isOpen={isMoveDialogOpen}
        testCaseIds={selectedCaseIds}
        projectId={projectId}
        targetFolderId={targetFolderId}
        isDisabled={!isDeveloper}
        onCancel={() => setIsMoveDialogOpen(false)}
        onMoved={refreshCases}
        messages={messages}
      />

      <CaseImportDialog
        isOpen={isImportDialogOpen}
        folderId={Number(folderId)}
        isDisabled={!isDeveloper}
        onImport={handleImport}
        onCancel={() => setIsImportDialogOpen(false)}
        messages={messages}
      />

      <DeleteConfirmDialog
        isOpen={isDeleteConfirmDialogOpen}
        onCancel={closeDeleteConfirmDialog}
        onConfirm={onConfirm}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}
