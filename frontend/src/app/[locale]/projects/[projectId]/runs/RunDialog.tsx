'use client';
import { useState } from 'react';
import { Button, Input, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@heroui/react';
import RichTextEditor from '@/components/RichTextEditor';
import type { RunsMessages } from '@/types/run';

type Props = {
  isOpen: boolean;
  onCancel: () => void;
  onSubmit: (name: string, description: string) => void;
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

  const submit = () => {
    if (!name.trim()) {
      setIsInvalid(true);
      return;
    }
    onSubmit(name.trim(), description);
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
          <Button variant="light" onPress={onCancel}>
            {messages.close}
          </Button>
          <Button color="primary" onPress={submit}>
            {messages.create}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
