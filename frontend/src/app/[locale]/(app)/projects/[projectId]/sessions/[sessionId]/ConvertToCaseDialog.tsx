'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
} from '@heroui/react';
import AsyncButton from '@/components/AsyncButton';
import { priorities } from '@/config/selection';
import { flattenFolders } from '@/utils/folderOptions';
import type { ApiConvertToCaseInput, ApiFolder, ApiSessionEntry, PriorityUid } from '@/types/api';
import type { PriorityMessages } from '@/types/priority';
import type { SessionsMessages } from '@/types/session';

type Props = {
  entry: ApiSessionEntry | null;
  folders: ApiFolder[];
  messages: SessionsMessages;
  priorityMessages: PriorityMessages;
  onCancel: () => void;
  onSubmit: (entry: ApiSessionEntry, payload: ApiConvertToCaseInput) => Promise<void>;
};

/** Pilih folder (dan opsional judul/prioritas) untuk test case dari catatan sesi. */
export default function ConvertToCaseDialog({ entry, folders, messages, priorityMessages, onCancel, onSubmit }: Props) {
  const [folderId, setFolderId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<PriorityUid>('medium');
  const [isSaving, setIsSaving] = useState(false);
  const options = useMemo(() => flattenFolders(folders), [folders]);

  useEffect(() => {
    if (!entry) return;
    setFolderId((current) => current ?? options[0]?.folder.id ?? null);
    setTitle('');
    setPriority('medium');
  }, [entry, options]);

  const submit = async () => {
    if (!entry || !folderId) return;
    setIsSaving(true);
    try {
      await onSubmit(entry, { folder_id: folderId, title: title.trim() || null, priority });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={entry !== null} onOpenChange={(open) => !open && onCancel()}>
      <ModalContent>
        <ModalHeader>{messages.toTestCase}</ModalHeader>
        <ModalBody>
          <Select
            size="sm"
            variant="bordered"
            label={messages.folder}
            isRequired
            selectedKeys={folderId ? [String(folderId)] : []}
            onSelectionChange={(keys) => {
              const key = Array.from(keys as Set<string>)[0];
              setFolderId(key ? Number(key) : null);
            }}
          >
            {options.map(({ folder, depth }) => (
              <SelectItem key={String(folder.id)} textValue={folder.name}>
                <span style={{ paddingLeft: `${depth * 12}px` }}>{folder.name}</span>
              </SelectItem>
            ))}
          </Select>
          <Input
            size="sm"
            variant="bordered"
            label={messages.title}
            description={messages.caseTitleHint}
            maxLength={255}
            value={title}
            onValueChange={setTitle}
          />
          <Select
            size="sm"
            variant="bordered"
            label={messages.priority}
            selectedKeys={[priority]}
            onSelectionChange={(keys) => {
              const key = Array.from(keys as Set<string>)[0] as PriorityUid | undefined;
              if (key) setPriority(key);
            }}
          >
            {priorities.map((item) => (
              <SelectItem key={item.uid}>{priorityMessages[item.uid]}</SelectItem>
            ))}
          </Select>
        </ModalBody>
        <ModalFooter>
          <Button size="sm" variant="light" onPress={onCancel}>
            {messages.cancel}
          </Button>
          <AsyncButton size="sm" color="primary" isLoading={isSaving} isDisabled={!folderId} onPress={submit}>
            {messages.create}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
