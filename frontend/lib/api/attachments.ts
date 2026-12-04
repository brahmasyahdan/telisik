import { api } from './client';
import type { ApiAttachment, ApiResource } from '@/types/api';

export async function uploadCaseAttachments(caseId: number, files: File[], title?: string) {
  const form = new FormData();
  files.forEach((file) => form.append('files[]', file));
  if (title) form.append('title', title);
  const res = await api.post<ApiResource<ApiAttachment[]>>(`cases/${caseId}/attachments`, form);
  return res.data;
}

export async function deleteAttachment(attachmentId: number) {
  await api.delete<undefined>(`attachments/${attachmentId}`);
}

/** Signed URL baru (URL pada resource kedaluwarsa setelah ±30 menit). */
export async function fetchAttachmentUrl(attachmentId: number) {
  return api.get<{ url: string; preview_url: string | null; expires_in: number }>(`attachments/${attachmentId}/url`);
}

/** Buka unduhan lampiran memakai signed URL yang selalu segar. */
export async function openAttachment(attachment: ApiAttachment, inline = false) {
  const fresh = await fetchAttachmentUrl(attachment.id);
  const url = inline && fresh.preview_url ? fresh.preview_url : fresh.url;
  window.open(url, '_blank', 'noopener');
}
