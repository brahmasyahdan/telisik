'use client';
import { useState } from 'react';
import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Select,
  SelectItem,
  Textarea,
} from '@heroui/react';
import { Bug, ClipboardList, FileText, MoreVertical, Pencil, Trash } from 'lucide-react';
import { EntryTypeChip } from '../SessionChips';
import { formatDuration } from '../sessionState';
import AsyncButton from '@/components/AsyncButton';
import { BugStatusChip } from '@/components/BugChips';
import UserAvatar from '@/components/UserAvatar';
import { openAttachment } from '@/lib/api/attachments';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { logError } from '@/utils/errorHandler';
import { SESSION_ENTRY_TYPES, type ApiAttachment, type ApiSessionEntry, type SessionEntryTypeUid } from '@/types/api';
import type { BugStatusMessages } from '@/types/bug';
import type { SessionEntryTypeMessages, SessionsMessages } from '@/types/session';

type Props = {
  entry: ApiSessionEntry;
  projectId: string;
  locale: string;
  canEdit: boolean;
  canCreateBug: boolean;
  canCreateCase: boolean;
  onSave: (entry: ApiSessionEntry, type: SessionEntryTypeUid, body: string) => Promise<boolean>;
  onDelete: (entry: ApiSessionEntry) => void;
  onCreateBug: (entry: ApiSessionEntry) => void;
  onCreateCase: (entry: ApiSessionEntry) => void;
  messages: SessionsMessages;
  entryTypeMessages: SessionEntryTypeMessages;
  bugStatusMessages: BugStatusMessages;
};

/** Satu catatan di lini masa sesi: posisi timer, jenis, penulis, isi, lampiran, dan hasil konversinya. */
export default function EntryItem({
  entry,
  projectId,
  locale,
  canEdit,
  canCreateBug,
  canCreateCase,
  onSave,
  onDelete,
  onCreateBug,
  onCreateCase,
  messages,
  entryTypeMessages,
  bugStatusMessages,
}: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const [type, setType] = useState<SessionEntryTypeUid>(entry.type);
  const [body, setBody] = useState(entry.body);

  const startEditing = () => {
    setType(entry.type);
    setBody(entry.body);
    setIsEditing(true);
  };
  const save = async () => {
    if (body.trim() === '') return;
    if (await onSave(entry, type, body)) setIsEditing(false);
  };

  const canConvertToCase = canCreateCase && (!entry.converted_test_case || entry.converted_test_case.is_deleted);
  const actionKeys = [
    ...(canCreateBug ? ['bug'] : []),
    ...(canConvertToCase ? ['case'] : []),
    ...(canEdit ? ['edit', 'delete'] : []),
  ];
  const images = entry.attachments.filter((a) => a.is_image && a.preview_url && a.mime_type !== 'image/svg+xml');
  const files = entry.attachments.filter((a) => !images.includes(a));
  const open = (attachment: ApiAttachment, inline: boolean) =>
    openAttachment(attachment, inline).catch((error) => logError('Error opening attachment', error));

  return (
    <li
      className="flex gap-3 py-3"
      aria-label={`${entryTypeMessages[entry.type]} ${formatDuration(entry.offset_seconds)}`}
    >
      <span className="w-14 shrink-0 pt-0.5 text-right font-mono text-xs tabular-nums text-default-500">
        {formatDuration(entry.offset_seconds)}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <EntryTypeChip type={entry.type} messages={entryTypeMessages} />
          {entry.author && (
            <span className="flex items-center gap-1 text-xs text-default-500">
              <UserAvatar size={18} username={entry.author.name} avatarUrl={entry.author.avatar_url} />
              {entry.author.name}
            </span>
          )}
          {actionKeys.length > 0 && !isEditing && (
            // Membuka menu memindahkan fokus ke popover; bila menu berada di dekat tepi bawah layar,
            // browser menggulir halaman dan popover bawaan langsung tertutup karena scroll itu.
            <Dropdown shouldCloseOnScroll={false}>
              <DropdownTrigger>
                <Button
                  isIconOnly
                  size="sm"
                  variant="light"
                  radius="full"
                  className="ms-auto"
                  aria-label={messages.actions}
                >
                  <MoreVertical size={16} />
                </Button>
              </DropdownTrigger>
              <DropdownMenu aria-label={messages.actions}>
                {actionKeys.map((key) => {
                  switch (key) {
                    case 'bug':
                      return (
                        <DropdownItem key="bug" startContent={<Bug size={16} />} onPress={() => onCreateBug(entry)}>
                          {messages.toBug}
                        </DropdownItem>
                      );
                    case 'case':
                      return (
                        <DropdownItem
                          key="case"
                          startContent={<ClipboardList size={16} />}
                          onPress={() => onCreateCase(entry)}
                        >
                          {messages.toTestCase}
                        </DropdownItem>
                      );
                    case 'edit':
                      return (
                        <DropdownItem key="edit" startContent={<Pencil size={16} />} onPress={startEditing}>
                          {messages.edit}
                        </DropdownItem>
                      );
                    default:
                      return (
                        <DropdownItem
                          key="delete"
                          className="text-danger"
                          startContent={<Trash size={16} />}
                          onPress={() => onDelete(entry)}
                        >
                          {messages.deleteEntry}
                        </DropdownItem>
                      );
                  }
                })}
              </DropdownMenu>
            </Dropdown>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-2">
            <Select
              size="sm"
              variant="bordered"
              className="max-w-48"
              aria-label={messages.noteType}
              selectedKeys={[type]}
              onSelectionChange={(keys) => {
                const key = Array.from(keys as Set<string>)[0] as SessionEntryTypeUid | undefined;
                if (key) setType(key);
              }}
            >
              {SESSION_ENTRY_TYPES.map((uid) => (
                <SelectItem key={uid}>{entryTypeMessages[uid]}</SelectItem>
              ))}
            </Select>
            <Textarea variant="bordered" minRows={2} maxLength={20000} value={body} onValueChange={setBody} />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="light" onPress={() => setIsEditing(false)}>
                {messages.cancel}
              </Button>
              <AsyncButton size="sm" color="primary" isDisabled={body.trim() === ''} onPress={save}>
                {messages.save}
              </AsyncButton>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm">{entry.body}</p>
        )}

        {entry.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((image) => (
              <button
                key={image.id}
                type="button"
                className="overflow-hidden rounded-small border-1 border-divider transition-opacity hover:opacity-80"
                title={image.original_name}
                onClick={() => open(image, true)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.preview_url ?? ''} alt={image.original_name} className="h-20 w-28 object-cover" />
              </button>
            ))}
            {files.map((file) => (
              <Button
                key={file.id}
                size="sm"
                variant="flat"
                startContent={<FileText size={14} />}
                className="max-w-56"
                onPress={() => open(file, false)}
              >
                <span className="truncate">{file.original_name}</span>
              </Button>
            ))}
          </div>
        )}

        {(entry.bugs.length > 0 || entry.converted_test_case) && (
          <ul className="space-y-1 text-sm">
            {entry.bugs.map((bug) => (
              <li key={bug.id} className="flex min-w-0 items-center gap-2">
                <Bug size={14} className="shrink-0 text-danger" />
                <Link
                  href={`/projects/${projectId}/bugs/${bug.id}`}
                  locale={locale}
                  className={`${NextUiLinkClasses} truncate`}
                >
                  #{bug.number} {bug.title}
                </Link>
                <BugStatusChip status={bug.status} messages={bugStatusMessages} />
              </li>
            ))}
            {entry.converted_test_case && (
              <li className="flex min-w-0 items-center gap-2">
                <ClipboardList size={14} className="shrink-0 text-primary" />
                <span className="shrink-0 text-default-500">{messages.testCase}:</span>
                {entry.converted_test_case.is_deleted ? (
                  <span className="truncate">
                    {entry.converted_test_case.title} {messages.deleted}
                  </span>
                ) : (
                  <Link
                    href={`/projects/${projectId}/folders/${entry.converted_test_case.folder_id}/cases/${entry.converted_test_case.id}`}
                    locale={locale}
                    className={`${NextUiLinkClasses} truncate`}
                  >
                    {entry.converted_test_case.title}
                  </Link>
                )}
              </li>
            )}
          </ul>
        )}
      </div>
    </li>
  );
}
