'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
import { addToast, Spinner } from '@heroui/react';
import { Plus } from 'lucide-react';
import { Tree } from 'react-arborist';
import FolderDialog from './FolderDialog';
import FolderItem from './FolderItem';
import AsyncButton from '@/components/AsyncButton';
import { usePathname, useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import useGetCurrentIds from '@/utils/useGetCurrentIds';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { FolderType, FoldersMessages, TreeNodeData } from '@/types/folder';
import { logError } from '@/utils/errorHandler';
import { fetchFolders, createFolder, updateFolder, deleteFolder, duplicateFolder } from '@/lib/api/folders';
import { buildFolderTree } from '@/utils/buildFolderTree';
import { emitMoveEvent } from '@/utils/testCaseMoveEvent';

type Props = {
  projectId: string;
  messages: FoldersMessages;
  locale: string;
};

export default function FoldersPane({ projectId, messages, locale }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const [folders, setFolders] = useState<FolderType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { folderId } = useGetCurrentIds();
  const [isFolderDialogOpen, setIsFolderDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null);
  const [parentFolderId, setParentFolderId] = useState<number | null>(null);

  // Daftar folder dimuat sekali per proyek; berpindah folder hanya mengubah pilihan,
  // tidak memuat ulang seluruh pohon dari API.
  useEffect(() => {
    if (!isSignedIn) {
      return;
    }
    let active = true;
    fetchFolders(Number(projectId))
      .then((fetchedFolders) => {
        if (active) {
          setFolders(fetchedFolders);
        }
      })
      .catch((error: unknown) => logError('Error fetching folders:', error))
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isSignedIn, projectId]);

  const treeData = useMemo<TreeNodeData[]>(() => buildFolderTree(folders), [folders]);
  const selectedFolder = useMemo(() => folders.find((folder) => folder.id === folderId) ?? null, [folders, folderId]);

  // Halaman /folders tanpa folder terpilih diarahkan ke folder pertama.
  useEffect(() => {
    if (treeData.length > 0 && pathname === `/projects/${projectId}/folders`) {
      router.push(`/projects/${projectId}/folders/${treeData[0].folderData.id}/cases`, { locale });
    }
  }, [treeData, pathname, projectId, router, locale]);

  const openDialogForCreate = (folderId: number | null = null) => {
    setParentFolderId(folderId);
    setIsFolderDialogOpen(true);
    setEditingFolder(null);
  };

  const closeDialog = () => {
    setIsFolderDialogOpen(false);
    setEditingFolder(null);
    setParentFolderId(null);
  };

  const reloadTree = async () => {
    setFolders(await fetchFolders(Number(projectId)));
  };

  const onSubmit = async (name: string, detail: string) => {
    try {
      if (editingFolder) {
        await updateFolder(editingFolder.id, { name, description: detail || null });
      } else {
        await createFolder(Number(projectId), { name, description: detail || null, parent_id: parentFolderId });
      }
      await reloadTree();
      closeDialog();
    } catch (error: unknown) {
      logError('Error saving folder:', error);
    }
  };

  const onDuplicateClick = async (folderId: number) => {
    try {
      const copy = await duplicateFolder(folderId);
      await reloadTree();
      addToast({ title: messages.folderDuplicated, color: 'success' });
      router.push(`/projects/${projectId}/folders/${copy.id}/cases`, { locale });
    } catch (error: unknown) {
      logError('Error duplicating folder:', error);
    }
  };

  const onEditClick = (folder: FolderType) => {
    setEditingFolder(folder);
    setParentFolderId(folder.parent_id);
    setIsFolderDialogOpen(true);
  };

  const [isDeleteConfirmDialogOpen, setIsDeleteConfirmDialogOpen] = useState(false);
  const [deleteFolderId, setDeleteFolderId] = useState<number | null>(null);

  const closeDeleteConfirmDialog = () => {
    setIsDeleteConfirmDialogOpen(false);
    setDeleteFolderId(null);
  };

  const onDeleteClick = (deleteFolderId: number) => {
    setDeleteFolderId(deleteFolderId);
    setIsDeleteConfirmDialogOpen(true);
  };

  const onConfirm = async () => {
    if (deleteFolderId) {
      await deleteFolder(deleteFolderId);
      await reloadTree();
      router.push(`/projects/${projectId}/folders`, { locale });
      closeDeleteConfirmDialog();
    }
  };

  // **************************************************************************
  // move test case
  // **************************************************************************
  const handleDragOver = (e: React.DragEvent) => {
    e.stopPropagation();
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, dropFolderId: string) => {
    e.stopPropagation();
    const ids = JSON.parse(e.dataTransfer.getData('application/json'));
    emitMoveEvent(ids, Number(dropFolderId));
  };

  return (
    <>
      <div className="min-h-[calc(100vh-64px)] border-r-1 dark:border-neutral-700">
        <AsyncButton
          startContent={<Plus size={16} />}
          size="sm"
          variant="bordered"
          className="m-2"
          isDisabled={!context.isProjectDeveloper(Number(projectId))}
          onPress={() => openDialogForCreate()}
        >
          {messages.newFolder}
        </AsyncButton>

        {isLoading && (
          <div className="flex justify-center py-8">
            <Spinner size="sm" />
          </div>
        )}

        {treeData.length > 0 && (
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
            {(props) => (
              <div onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, props.node.id)}>
                <FolderItem
                  {...props}
                  projectId={projectId}
                  selectedFolder={selectedFolder}
                  locale={locale}
                  messages={messages}
                  openDialogForCreate={openDialogForCreate}
                  onEditClick={onEditClick}
                  onDeleteClick={onDeleteClick}
                  onDuplicateClick={onDuplicateClick}
                />
              </div>
            )}
          </Tree>
        )}
      </div>

      <FolderDialog
        isOpen={isFolderDialogOpen}
        editingFolder={editingFolder}
        onCancel={closeDialog}
        onSubmit={onSubmit}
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
