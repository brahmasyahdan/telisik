'use client';
import { useEffect, useState } from 'react';
import { Button, Card, CardBody, Tooltip } from '@heroui/react';
import { ArrowUpFromLine, FileText, Film, X } from 'lucide-react';
import {
  ATTACHMENT_ACCEPT,
  MAX_ATTACHMENT_MB,
  attachmentProblem,
  namePastedFile,
  type AttachmentProblem,
} from '@/config/attachments';

export type PendingAttachmentsMessages = {
  attachments: string;
  attachmentsHint: string;
  clickToUpload: string;
  orDragAndDrop: string;
  maxFileSize: string;
  removeFile: string;
  fileTooLarge: string;
  fileTypeNotAllowed: string;
};

type Props = {
  files: File[];
  onChange: (files: File[]) => void;
  isDisabled?: boolean;
  inputId: string;
  /** Tangkap gambar yang ditempel (Ctrl+V) di mana pun pada halaman. */
  acceptPaste?: boolean;
  messages: PendingAttachmentsMessages;
};

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/**
 * Lampiran yang dipilih sebelum datanya tersimpan (mis. bug baru). File hanya disimpan di browser;
 * pemanggil mengunggahnya setelah entitasnya dibuat.
 */
export default function PendingAttachments({
  files,
  onChange,
  isDisabled = false,
  inputId,
  acceptPaste = false,
  messages,
}: Props) {
  const [rejected, setRejected] = useState<{ name: string; problem: AttachmentProblem }[]>([]);

  const add = (incoming: File[]) => {
    if (isDisabled || incoming.length === 0) return;
    const accepted: File[] = [];
    const problems: { name: string; problem: AttachmentProblem }[] = [];
    incoming.forEach((file) => {
      const problem = attachmentProblem(file);
      if (problem) problems.push({ name: file.name, problem });
      else if (!files.some((existing) => sameFile(existing, file))) accepted.push(file);
    });
    setRejected(problems);
    if (accepted.length > 0) onChange([...files, ...accepted]);
  };

  useEffect(() => {
    if (!acceptPaste || isDisabled) return;
    const onPaste = (event: ClipboardEvent) => {
      const pasted = Array.from(event.clipboardData?.files ?? []);
      if (pasted.length === 0) return;
      event.preventDefault();
      add(pasted.map((file) => namePastedFile(file)));
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  });

  // Pratinjau lokal untuk gambar & video. URL dibuat dan dicabut di efek yang sama: di React Strict
  // Mode efek dijalankan dua kali, jadi URL dari useMemo akan sudah dicabut saat ditampilkan.
  const [previewUrls, setPreviewUrls] = useState<Map<File, string>>(new Map());
  useEffect(() => {
    const urls = new Map<File, string>();
    files.forEach((file) => {
      if (file.type.startsWith('image/') || file.type.startsWith('video/')) urls.set(file, URL.createObjectURL(file));
    });
    setPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);
  const previews = files.map((file) => ({
    file,
    kind: file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'other',
    url: previewUrls.get(file) ?? null,
  }));

  const problemText = (problem: AttachmentProblem) =>
    problem === 'too_large' ? `${messages.fileTooLarge} (${MAX_ATTACHMENT_MB} MB)` : messages.fileTypeNotAllowed;

  return (
    <section aria-label={messages.attachments} className="space-y-2">
      <div className="text-small text-foreground-500">
        {messages.attachments} {files.length > 0 && `(${files.length})`}
      </div>
      <p className="text-xs text-default-500">{messages.attachmentsHint}</p>

      {previews.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {previews.map(({ file, kind, url }) => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`}>
              <Card shadow="none" radius="sm" className="w-36 border-1 border-divider">
                <CardBody className="gap-1 p-2">
                  <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-small bg-default-100">
                    {kind === 'image' && url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={file.name} className="h-full w-full object-cover" />
                    )}
                    {kind === 'video' && url && (
                      <>
                        <video src={url} muted preload="metadata" className="h-full w-full object-cover" />
                        <Film size={18} className="absolute bottom-1 left-1 text-white drop-shadow" />
                      </>
                    )}
                    {kind === 'other' && <FileText size={28} className="text-default-400" />}
                    <Tooltip content={messages.removeFile}>
                      <Button
                        isIconOnly
                        size="sm"
                        radius="full"
                        variant="flat"
                        className="absolute right-1 top-1 h-6 w-6 min-w-6 bg-background/80"
                        aria-label={`${messages.removeFile}: ${file.name}`}
                        isDisabled={isDisabled}
                        onPress={() => onChange(files.filter((existing) => existing !== file))}
                      >
                        <X size={14} />
                      </Button>
                    </Tooltip>
                  </div>
                  <p className="truncate text-xs" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-xs text-default-400">{formatSize(file.size)}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <div
        className="w-full max-w-96"
        onDrop={(event) => {
          event.preventDefault();
          add(Array.from(event.dataTransfer?.files ?? []));
        }}
        onDragOver={(event) => event.preventDefault()}
      >
        <label
          htmlFor={inputId}
          className={`flex h-28 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-neutral-200 bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-700 ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-600'}`}
        >
          <ArrowUpFromLine size={20} />
          <p className="mt-2 text-center text-sm text-neutral-500 dark:text-neutral-400">
            <span className="font-semibold">{messages.clickToUpload}</span>
            <span>{messages.orDragAndDrop}</span>
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {messages.maxFileSize}: {MAX_ATTACHMENT_MB} MB
          </p>
          <input
            id={inputId}
            type="file"
            className="hidden"
            accept={ATTACHMENT_ACCEPT}
            multiple
            disabled={isDisabled}
            onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              event.target.value = '';
              add(selected);
            }}
          />
        </label>
      </div>

      {rejected.length > 0 && (
        <ul className="space-y-0.5 text-xs text-danger" role="alert">
          {rejected.map(({ name, problem }) => (
            <li key={name}>
              {name}: {problemText(problem)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
