import type { MessagesOf } from '@/utils/messages';

export type SettingsMessages = {
  projectManagement: string;
  projectName: string;
  projectDetail: string;
  projectOwner: string;
  editProject: string;
  publicity: string;
  public: string;
  private: string;
  deleteProject: string;
  delete: string;
  close: string;
  areYouSure: string;
  tagManagement: string;
  tagName: string;
  addTag: string;
  noTagsAvailable: string;
  deleteTag: string;
  areYouSureDeleteTag: string;
  tagCreated: string;
  tagUpdated: string;
  tagDeleted: string;
  tagErrorEmpty: string;
  tagErrorMinLength: string;
  tagErrorMaxLength: string;
  tagErrorCreate: string;
  tagErrorUpdate: string;
  tagErrorDelete: string;
};

/** Kunci namespace `Settings` untuk kartu halaman bug publik. */
export const PUBLIC_PAGE_MESSAGE_KEYS = [
  'public_bug_page',
  'public_bug_page_hint',
  'enable_public_bug_page',
  'public_bugs_noindex',
  'public_page_url',
  'open_public_page',
  'saved',
  'failed_to_save',
] as const;

export type PublicPageMessages = MessagesOf<typeof PUBLIC_PAGE_MESSAGE_KEYS>;
