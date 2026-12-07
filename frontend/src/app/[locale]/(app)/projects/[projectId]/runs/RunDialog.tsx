'use client';
import { useState } from 'react';
import { Input, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@heroui/react';
import AsyncButton from '@/components/AsyncButton';
import RichTextEditor from '@/components/RichTextEditor';
import type { RunsMessages } from '@/types/run';

type Props = {
  isOpen: boolean;
  onCancel: () => void;
  onSubmit: (name: string, description: string) => void | Promise<void>;
  messages: RunsMessages;
};

/** Dialog membuat run baru; detail lain (status, case) diatur di editor run. */
export default function RunDialog({ isOpen, onCancel, onSubmit, messages }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);

  const reset = () => {
    setName('');
    setDescription('');
    setIsInvalid(false);
  };

  const submit = async () => {
    if (!name.trim()) {
      setIsInvalid(true);
      return;
    }
    await onSubmit(name.trim(), description);
    reset();
  };

  return (
    <Modal
      isOpen={isOpen}
      size="2xl"
      onOpenChange={() => {
        reset();
        onCancel();
      }}
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">{messages.newRun}</ModalHeader>
        <ModalBody>
          <Input
            autoFocus
            type="text"
            label={messages.runName}
            value={name}
            isInvalid={isInvalid}
            errorMessage={isInvalid ? messages.pleaseEnter : ''}
            maxLength={255}
            onValueChange={(v) => {
              setName(v);
              setIsInvalid(false);
            }}
          />
          <RichTextEditor label={messages.runDescription} value={description} onChange={setDescription} />
        </ModalBody>
        <ModalFooter>
          <AsyncButton variant="light" onPress={onCancel}>
            {messages.close}
          </AsyncButton>
          <AsyncButton color="primary" onPress={submit}>
            {messages.create}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
