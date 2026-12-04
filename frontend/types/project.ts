import type { LegacyFolderType } from './legacyCase';
import { RunType } from './run';

import type { ApiProject } from './api';

/** Project dari API (`ProjectResource`). */
export type ProjectType = ApiProject;

/**
 * @deprecated Bentuk data dashboard lama (`GET /home/:id`). Diganti endpoint
 * `GET /projects/{id}/dashboard` di M4.
 */
export type LegacyHomeProjectType = {
  id: number;
  name: string;
  detail: string;
  isPublic: boolean;
  userId: number;
  createdAt: string;
  updatedAt: string;
  Folders: LegacyFolderType[];
  Runs: RunType[];
};

export type ProjectDialogMessages = {
  project: string;
  projectName: string;
  projectDetail: string;
  public: string;
  private: string;
  ifYouMakePublic: string;
  close: string;
  create: string;
  update: string;
  pleaseEnter: string;
};

export type ProjectsMessages = {
  projectList: string;
  newProject: string;
  id: string;
  publicity: string;
  public: string;
  private: string;
  name: string;
  detail: string;
  lastUpdate: string;
  noProjectsFound: string;
};

export type ProjectMessages = {
  toggleSidebar: string;
  home: string;
  testCases: string;
  testRuns: string;
  members: string;
  settings: string;
};
