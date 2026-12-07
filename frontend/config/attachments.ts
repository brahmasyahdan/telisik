/**
 * Batasan lampiran, harus sama dengan backend: AttachmentService::ALLOWED_EXTENSIONS dan
 * `telisik.attachments.max_kb` / `max_files` (backend/config/telisik.php).
 */
export const ATTACHMENT_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'svg',
  'pdf',
  'txt',
  'log',
  'csv',
  'json',
  'xml',
  'md',
  'har',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'odt',
  'ods',
  'zip',
  'gz',
  'tar',
  '7z',
  'mp4',
  'webm',
  'mov',
] as const;

export const MAX_ATTACHMENT_MB = 50;

/** Nilai atribut `accept` untuk input file. */
export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(',');

export type AttachmentProblem = 'too_large' | 'type_not_allowed';

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

/** Periksa file sebelum diunggah; `null` = boleh. */
export function attachmentProblem(file: Pick<File, 'name' | 'size'>): AttachmentProblem | null {
  if (!(ATTACHMENT_EXTENSIONS as readonly string[]).includes(extensionOf(file.name))) return 'type_not_allowed';
  if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) return 'too_large';
  return null;
}

/**
 * Gambar dari clipboard (Ctrl+V) biasanya bernama "image.png"; beri nama unik bertanggal agar
 * beberapa tempelan tidak tertukar.
 */
export function namePastedFile(file: File, now: Date = new Date()): File {
  if (file.name && file.name !== 'image.png') return file;
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const extension = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
  return new File([file], `screenshot-${stamp}-${Math.random().toString(36).slice(2, 6)}.${extension}`, {
    type: file.type,
  });
}
