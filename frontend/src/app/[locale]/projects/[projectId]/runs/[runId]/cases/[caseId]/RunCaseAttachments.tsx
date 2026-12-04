'use client';
import { addToast } from '@heroui/react';
import AttachmentsEditor from '@/components/AttachmentsEditor';
import { uploadRunCaseAttachments } from '@/lib/api/runs';
import { deleteAttachment } from '@/lib/api/attachments';
import { isApiError } from '@/lib/api/client';
import { logError } from '@/utils/errorHandler';
import type { ApiAttachment } from '@/types/api';
import type { AttachmentMessages } from '@/types/attachment';

type Props = {
  runCaseId: number;
  attachments: ApiAttachment[];
  isDisabled: boolean;
  messages: AttachmentMessages;
  onChange: (attachments: ApiAttachment[]) => void;
};

/** Lampiran bukti eksekusi (screenshot, log) pada run case. */
export default function RunCaseAttachments({ runCaseId, attachments, isDisabled, messages, onChange }: Props) {
  const onUpload = async (files: File[]) => {
    try {
      const uploaded = await uploadRunCaseAttachments(runCaseId, files);
      onChange([...attachments, ...uploaded]);
      addToast({ title: 'Success', color: 'success', description: messages.attachmentUploaded });
    } catch (error: unknown) {
      logError('Error uploading run case attachments', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : messages.failedToUploadAttachment,
      });
    }
  };

  const onDelete = async (attachmentId: number) => {
    try {
      await deleteAttachment(attachmentId);
      onChange(attachments.filter((attachment) => attachment.id !== attachmentId));
      addToast({ title: 'Success', color: 'success', description: messages.attachmentDeleted });
    } catch (error: unknown) {
      logError('Error deleting attachment', error);
      addToast({ title: 'Error', color: 'danger', description: messages.failedToDeleteAttachment });
    }
  };

  return (
    <div className="p-1 sm:p-4">
      {attachments.length === 0 && <p className="text-sm text-default-500 mb-3">{messages.noAttachments}</p>}
      <AttachmentsEditor
        isDisabled={isDisabled}
        attachments={attachments}
        onUpload={onUpload}
        onDelete={onDelete}
        messages={messages}
        inputId={`run-case-${runCaseId}-files`}
      />
    </div>
  );
}
