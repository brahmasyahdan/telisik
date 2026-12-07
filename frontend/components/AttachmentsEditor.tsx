'use client';
import {
  Image,
  Tooltip,
  Card,
  CardBody,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Spinner,
} from '@heroui/react';
import { Trash, ArrowDownToLine, ArrowUpFromLine, FileText } from 'lucide-react';
import { useState } from 'react';
import AsyncButton from '@/components/AsyncButton';
import type { ApiAttachment } from '@/types/api';
import { AttachmentsEditorMessages } from '@/types/attachment';
import { openAttachment } from '@/lib/api/attachments';
import { logError } from '@/utils/errorHandler';

type Props = {
  isDisabled: boolean;
  attachments: ApiAttachment[];
  onUpload: (files: File[]) => Promise<void> | void;
  onDelete: (attachmentId: number) => void;
  messages: AttachmentsEditorMessages;
  inputId?: string;
  maxFileSizeMb?: number;
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Daftar & unggah lampiran. File disajikan lewat signed URL berumur pendek dari API;
 * unduhan selalu meminta URL baru agar tidak kedaluwarsa.
 */
export default function AttachmentsEditor({
  isDisabled = false,
  attachments = [],
  onUpload,
  onDelete,
  messages,
  inputId = 'dropzone-file',
  maxFileSizeMb = 50,
}: Props) {
  const [preview, setPreview] = useState<ApiAttachment | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const images = attachments.filter((a) => a.is_image && a.preview_url && a.mime_type !== 'image/svg+xml');
  const others = attachments.filter((a) => !images.includes(a));

  const upload = async (files: File[]) => {
    if (isDisabled || files.length === 0) return;
    setIsUploading(true);
    try {
      await onUpload(files);
    } finally {
      setIsUploading(false);
    }
  };

  const download = (attachment: ApiAttachment) =>
    openAttachment(attachment).catch((error) => logError('Error downloading attachment', error));

  const label = (attachment: ApiAttachment) => attachment.title || attachment.original_name;

  return (
    <>
      <div className="flex flex-wrap mt-3">
        {images.map((image) => (
          <Card key={image.id} radius="sm" className="mt-2 me-2 max-w-md">
            <CardBody>
              <button
                type="button"
                className="cursor-zoom-in transition-opacity hover:opacity-80"
                onClick={() => setPreview(image)}
              >
                <Image alt={label(image)} src={image.preview_url ?? ''} className="object-cover h-40 w-40" />
              </button>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate max-w-32 text-sm" title={label(image)}>
                  {label(image)}
                </p>
                <Tooltip content={messages.delete}>
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    isDisabled={isDisabled}
                    className="bg-transparent rounded-full"
                    aria-label={messages.delete}
                    onPress={() => onDelete(image.id)}
                  >
                    <Trash size={16} />
                  </AsyncButton>
                </Tooltip>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {others.map((file) => (
        <Card key={file.id} radius="sm" className="mt-2 max-w-md">
          <CardBody>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={16} className="shrink-0" />
                <p className="truncate text-sm" title={label(file)}>
                  {label(file)}
                </p>
                <span className="text-xs text-neutral-500 shrink-0">{formatSize(file.size_bytes)}</span>
              </div>
              <div className="flex shrink-0">
                <Tooltip content={messages.download}>
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    className="bg-transparent rounded-full"
                    aria-label={messages.download}
                    onPress={() => download(file)}
                  >
                    <ArrowDownToLine size={16} />
                  </AsyncButton>
                </Tooltip>
                <Tooltip content={messages.delete}>
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    isDisabled={isDisabled}
                    className="bg-transparent rounded-full"
                    aria-label={messages.delete}
                    onPress={() => onDelete(file.id)}
                  >
                    <Trash size={16} />
                  </AsyncButton>
                </Tooltip>
              </div>
            </div>
          </CardBody>
        </Card>
      ))}

      <div
        className="flex items-center justify-center w-full max-w-96 mt-3"
        onDrop={(event) => {
          event.preventDefault();
          upload(Array.from(event.dataTransfer?.files ?? []));
        }}
        onDragOver={(event) => event.preventDefault()}
      >
        <label
          htmlFor={inputId}
          className={`flex flex-col items-center justify-center w-full h-32 border-2 border-neutral-200 border-dashed rounded-lg bg-neutral-50 dark:bg-neutral-700 hover:bg-neutral-100 dark:border-neutral-600 dark:hover:border-neutral-500 dark:hover:bg-neutral-600 ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
        >
          {isUploading ? (
            <Spinner />
          ) : (
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <ArrowUpFromLine />
              <p className="mb-2 text-sm text-neutral-500 dark:text-neutral-400">
                <span className="font-semibold">{messages.clickToUpload}</span>
                <span>{messages.orDragAndDrop}</span>
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {messages.maxFileSize}: {maxFileSizeMb} MB
              </p>
            </div>
          )}
          <input
            id={inputId}
            type="file"
            className="hidden"
            disabled={isDisabled || isUploading}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              upload(files);
            }}
            multiple
          />
        </label>
      </div>

      <Modal
        isOpen={preview !== null}
        size="full"
        onOpenChange={(isOpen) => {
          if (!isOpen) setPreview(null);
        }}
      >
        <ModalContent>
          {preview && (
            <>
              <ModalHeader className="flex flex-col gap-1">{label(preview)}</ModalHeader>
              <ModalBody className="flex items-center justify-center overflow-auto">
                <Image
                  removeWrapper
                  radius="none"
                  alt={label(preview)}
                  src={preview.preview_url ?? ''}
                  className="max-h-full max-w-full object-contain"
                />
              </ModalBody>
              <ModalFooter>
                <AsyncButton variant="light" onPress={() => setPreview(null)}>
                  {messages.close}
                </AsyncButton>
                <AsyncButton
                  color="primary"
                  startContent={<ArrowDownToLine size={16} />}
                  onPress={() => download(preview)}
                >
                  {messages.download}
                </AsyncButton>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </>
  );
}
