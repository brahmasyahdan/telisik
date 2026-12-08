'use client';
import { useEffect, useState } from 'react';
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
  Textarea,
} from '@heroui/react';
import {
  emptySessionForm,
  sessionFormErrors,
  sessionFormFrom,
  toSessionPayload,
  type SessionFormState,
} from './sessionState';
import AsyncButton from '@/components/AsyncButton';
import type { ApiProjectMember, ApiSession, ApiTag } from '@/types/api';
import type { SessionsMessages } from '@/types/session';

type Props = {
  isOpen: boolean;
  /** Ada = ubah sesi; tidak ada = sesi baru. */
  session?: ApiSession | null;
  members: ApiProjectMember[];
  tags: ApiTag[];
  currentUserId: number | null;
  messages: SessionsMessages;
  onCancel: () => void;
  onSubmit: (payload: ReturnType<typeof toSessionPayload>) => Promise<void>;
};

/** Form buat/ubah sesi: judul, charter, area, timebox, tester, tag. */
export default function SessionDialog({
  isOpen,
  session,
  members,
  tags,
  currentUserId,
  messages,
  onCancel,
  onSubmit,
}: Props) {
  const [form, setForm] = useState<SessionFormState>(() => emptySessionForm(currentUserId));
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setForm(session ? sessionFormFrom(session) : emptySessionForm(currentUserId));
    setIsSubmitted(false);
  }, [isOpen, session, currentUserId]);

  const errors = sessionFormErrors(form);
  const update = <K extends keyof SessionFormState>(key: K, value: SessionFormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    setIsSubmitted(true);
    if (errors.title || errors.charter || errors.timebox) return;
    setIsSaving(true);
    try {
      await onSubmit(toSessionPayload(form));
    } finally {
      setIsSaving(false);
    }
  };

  const users = members.flatMap((member) => (member.user ? [member.user] : []));
  // Tester yang bukan anggota lagi (mis. admin yang ikut menulis catatan) tetap bisa dipertahankan.
  const extraTesters = (session?.testers ?? []).filter((tester) => !users.some((user) => user.id === tester.id));

  return (
    <Modal isOpen={isOpen} onOpenChange={(open) => !open && onCancel()} size="2xl" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader>{session ? messages.editSession : messages.newSession}</ModalHeader>
        <ModalBody>
          <Input
            size="sm"
            variant="bordered"
            label={messages.title}
            isRequired
            autoFocus
            maxLength={255}
            value={form.title}
            onValueChange={(value) => update('title', value)}
            isInvalid={isSubmitted && errors.title}
            errorMessage={isSubmitted && errors.title ? messages.pleaseEnterTitle : undefined}
          />
          <Textarea
            size="sm"
            variant="bordered"
            label={messages.charter}
            placeholder={messages.charterPlaceholder}
            isRequired
            minRows={3}
            maxLength={20000}
            value={form.charter}
            onValueChange={(value) => update('charter', value)}
            isInvalid={isSubmitted && errors.charter}
            errorMessage={isSubmitted && errors.charter ? messages.pleaseEnterCharter : undefined}
          />
          <Textarea
            size="sm"
            variant="bordered"
            label={messages.areas}
            placeholder={messages.areasPlaceholder}
            minRows={1}
            maxLength={5000}
            value={form.areas}
            onValueChange={(value) => update('areas', value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-[10rem,1fr] gap-3">
            <Input
              size="sm"
              variant="bordered"
              type="number"
              min={1}
              max={1440}
              label={messages.timebox}
              endContent={<span className="text-xs text-default-500">{messages.minutes}</span>}
              value={form.timeboxMinutes}
              onValueChange={(value) => update('timeboxMinutes', value)}
              isInvalid={isSubmitted && errors.timebox}
              errorMessage={isSubmitted && errors.timebox ? messages.invalidTimebox : undefined}
            />
            <Select
              size="sm"
              variant="bordered"
              label={messages.testers}
              selectionMode="multiple"
              selectedKeys={new Set(form.testerIds.map(String))}
              onSelectionChange={(keys) =>
                update(
                  'testerIds',
                  Array.from(keys as Set<string>).map((key) => Number(key))
                )
              }
            >
              {[...users, ...extraTesters].map((user) => (
                <SelectItem key={String(user.id)}>{user.name}</SelectItem>
              ))}
            </Select>
          </div>
          {tags.length > 0 && (
            <Select
              size="sm"
              variant="bordered"
              label={messages.tags}
              selectionMode="multiple"
              selectedKeys={new Set(form.tagIds.map(String))}
              onSelectionChange={(keys) =>
                update(
                  'tagIds',
                  Array.from(keys as Set<string>).map((key) => Number(key))
                )
              }
            >
              {tags.map((tag) => (
                <SelectItem key={String(tag.id)}>{tag.name}</SelectItem>
              ))}
            </Select>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="light" size="sm" onPress={onCancel}>
            {messages.cancel}
          </Button>
          <AsyncButton color="primary" size="sm" isLoading={isSaving} onPress={submit}>
            {session ? messages.save : messages.create}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
