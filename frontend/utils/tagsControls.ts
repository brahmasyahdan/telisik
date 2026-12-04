import * as tagsApi from '@/lib/api/tags';

/**
 * Pembungkus kompatibel untuk komponen lama. Modul baru langsung pakai `@/lib/api/tags`.
 * Parameter `jwt` diabaikan: token diambil API client.
 */

async function fetchTags(_jwt: string, projectId: string | number) {
  return tagsApi.fetchTags(Number(projectId));
}

async function createTag(_jwt: string, projectId: string | number, tagName: string) {
  return tagsApi.createTag(Number(projectId), tagName);
}

async function updateTag(_jwt: string, _projectId: string | number, tagId: number, tagName: string) {
  return tagsApi.updateTag(tagId, tagName);
}

async function deleteTag(_jwt: string, _projectId: string | number, tagId: number) {
  return tagsApi.deleteTag(tagId);
}

export { fetchTags, createTag, updateTag, deleteTag };
