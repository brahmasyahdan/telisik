'use client';
import { useState } from 'react';
import { Button, Card, CardBody, Textarea } from '@heroui/react';
import { Send } from 'lucide-react';
import { ENTRY_TYPE_STYLES } from '../SessionChips';
import AsyncButton from '@/components/AsyncButton';
import PendingAttachments, { type PendingAttachmentsMessages } from '@/components/PendingAttachments';
import { SESSION_ENTRY_TYPES, type SessionEntryTypeUid } from '@/types/api';
import type { SessionEntryTypeMessages, SessionsMessages } from '@/types/session';

type Props = {
  isDisabled: boolean;
  /** Simpan catatan; kembalikan `true` bila berhasil agar form dikosongkan. */
  onSubmit: (type: SessionEntryTypeUid, body: string, files: File[]) => Promise<boolean>;
  messages: SessionsMessages;
  entryTypeMessages: SessionEntryTypeMessages;
  attachmentMessages: PendingAttachmentsMessages;
};

/** Input cepat catatan sesi: pilih jenis, tulis, lampirkan (atau tempel) screenshot, Ctrl+Enter. */
export default function EntryComposer({
  isDisabled,
  onSubmit,
  messages,
  entryTypeMessages,
  attachmentMessages,
}: Props) {
  const [type, setType] = useState<SessionEntryTypeUid>('note');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async () => {
    if (isDisabled || isSaving || body.trim() === '') return;
    setIsSaving(true);
    try {
      if (await onSubmit(type, body, files)) {
        setBody('');
        setFiles([]);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card shadow="sm" radius="sm">
      <CardBody className="gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label={messages.noteType}>
          {SESSION_ENTRY_TYPES.map((uid) => {
            const { color, Icon } = ENTRY_TYPE_STYLES[uid];
            const isActive = uid === type;
            return (
              <Button
                key={uid}
                size="sm"
                color={isActive ? color : 'default'}
                variant={isActive ? 'solid' : 'flat'}
                aria-pressed={isActive}
                startContent={<Icon size={14} />}
                isDisabled={isDisabled}
                onPress={() => setType(uid)}
              >
                {entryTypeMessages[uid]}
              </Button>
            );
          })}
        </div>
        <Textarea
          variant="bordered"
          aria-label={messages.addNote}
          placeholder={messages.notePlaceholder}
          minRows={2}
          maxLength={20000}
          value={body}
          isDisabled={isDisabled}
          onValueChange={setBody}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <PendingAttachments
          files={files}
          onChange={setFiles}
          isDisabled={isDisabled || isSaving}
          inputId="session-entry-files"
          acceptPaste
          messages={attachmentMessages}
        />
        <div className="flex justify-end">
          <AsyncButton
            size="sm"
            color="primary"
            startContent={<Send size={16} />}
            isLoading={isSaving}
            isDisabled={isDisabled || body.trim() === ''}
            onPress={submit}
          >
            {messages.addNote}
          </AsyncButton>
        </div>
      </CardBody>
    </Card>
  );
}
