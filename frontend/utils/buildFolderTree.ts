import { FolderType, TreeNodeData } from '@/types/folder';

/**
 * Susun daftar folder datar (dari API) menjadi tree, diurutkan berdasarkan `position` lalu `id`.
 * Folder yang parent-nya tidak ada di daftar diperlakukan sebagai root.
 */
export function buildFolderTree(folders: FolderType[]): TreeNodeData[] {
  const sorted = [...folders].sort((a, b) => a.position - b.position || a.id - b.id);
  const folderMap = new Map<number, TreeNodeData>();

  sorted.forEach((folder) => {
    folderMap.set(folder.id, {
      id: folder.id.toString(),
      name: folder.name,
      parentId: folder.parent_id,
      projectId: folder.project_id,
      casesCount: folder.cases_count ?? 0,
      folderData: folder,
      children: [],
    });
  });

  const tree: TreeNodeData[] = [];

  sorted.forEach((folder) => {
    const currentNode = folderMap.get(folder.id);
    if (!currentNode) return;

    const parent = folder.parent_id === null ? undefined : folderMap.get(folder.parent_id);
    if (parent && parent.children) {
      parent.children.push(currentNode);
    } else {
      tree.push(currentNode);
    }
  });

  return tree;
}
