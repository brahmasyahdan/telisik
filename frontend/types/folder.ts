import type { ApiFolder } from './api';

export type FolderType = ApiFolder;

export type FoldersMessages = {
  folder: string;
  newFolder: string;
  editFolder: string;
  deleteFolder: string;
  duplicateFolder: string;
  folderDuplicated: string;
  folderName: string;
  folderDetail: string;
  close: string;
  create: string;
  update: string;
  pleaseEnter: string;
  delete: string;
  areYouSure: string;
};

export type TreeNodeData = {
  id: string;
  name: string;
  parentId: number | null;
  projectId: number;
  casesCount: number;
  folderData: FolderType;
  children?: TreeNodeData[];
};
