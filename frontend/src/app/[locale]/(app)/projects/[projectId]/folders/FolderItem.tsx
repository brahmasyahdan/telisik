import { ChevronDown, ChevronRight, Folder, Plus } from 'lucide-react';
import { NodeApi } from 'react-arborist';
import { useContext } from 'react';
import { useSearchParams } from 'next/navigation';
import FolderEditMenu from './FolderEditMenu';
import AsyncButton from '@/components/AsyncButton';

import { FolderType, FoldersMessages, TreeNodeData } from '@/types/folder';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import TreeItem from '@/components/TreeItem';

interface FolderItemProps {
  node: NodeApi<TreeNodeData>;
  style: React.CSSProperties;
  projectId: string;
  selectedFolder: FolderType | null;
  locale: string;
  messages: FoldersMessages;
  openDialogForCreate: (folderId: number | null) => void;
  onEditClick: (folder: FolderType) => void;
  onDeleteClick: (folderId: number) => void;
  onDuplicateClick: (folderId: number) => void;
}

export default function FolderItem({
  node,
  style,
  projectId,
  selectedFolder,
  locale,
  messages,
  openDialogForCreate,
  onEditClick,
  onDeleteClick,
  onDuplicateClick,
}: FolderItemProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const context = useContext(TokenContext);
  const isSelected = selectedFolder && node.data.folderData.id === selectedFolder.id;

  const toggleButton =
    node.data.children && node.data.children.length > 0 ? (
      <AsyncButton
        size="sm"
        className="bg-transparent rounded-full h-6 w-6 min-w-4"
        isIconOnly
        onPress={() => node.toggle()}
      >
        {node.isOpen ? <ChevronDown size={20} color="#F7C24E" /> : <ChevronRight size={20} color="#F7C24E" />}
      </AsyncButton>
    ) : null;

  const actions = (
    <>
      <AsyncButton
        size="sm"
        isIconOnly
        className="bg-transparent rounded-full"
        isDisabled={!context.isProjectDeveloper(Number(projectId))}
        onPress={() => openDialogForCreate(node.data.folderData.id)}
      >
        <Plus size={16} />
      </AsyncButton>
      <FolderEditMenu
        folder={node.data.folderData}
        isDisabled={!context.isProjectDeveloper(Number(projectId))}
        onEditClick={onEditClick}
        onDeleteClick={onDeleteClick}
        onDuplicateClick={onDuplicateClick}
        messages={messages}
      />
    </>
  );

  const handleClick = () => {
    const currentParams = new URLSearchParams(searchParams.toString());
    const queryString = currentParams.toString();
    const url = `/projects/${projectId}/folders/${node.data.folderData.id}/cases${queryString ? `?${queryString}` : ''}`;
    router.push(url, { locale });
  };

  return (
    <TreeItem
      style={style}
      isSelected={isSelected}
      onClick={() => handleClick()}
      toggleButton={toggleButton}
      icon={<Folder size={20} color="#F7C24E" fill="#F7C24E" className="flex-shrink-0" />}
      label={
        <span className="flex items-center gap-2 min-w-0">
          <span className="truncate">{node.data.name}</span>
          <span className="text-xs text-neutral-500">{node.data.casesCount}</span>
        </span>
      }
      actions={actions}
    />
  );
}
