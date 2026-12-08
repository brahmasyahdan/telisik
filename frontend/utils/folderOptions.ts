import type { ApiFolder } from '@/types/api';

/** Urutkan folder sebagai pohon (induk lalu anak) dengan kedalaman untuk indentasi. */
export function flattenFolders(folders: ApiFolder[]): { folder: ApiFolder; depth: number }[] {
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
