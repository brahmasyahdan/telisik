'use client';
import { useState } from 'react';
import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Spinner, addToast } from '@heroui/react';
import { Copy, Forward } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { CasesMessages } from '@/types/case';
import { bulkCases } from '@/lib/api/cases';
import { logError } from '@/utils/errorHandler';

type Props = {
  isOpen: boolean;
  testCaseIds: number[];
  projectId: string;
  targetFolderId?: number;
  isDisabled: boolean;
  onCancel: () => void;
  onMoved: () => void;
  messages: CasesMessages;
};

export default function CaseMoveDialog({
  isOpen,
  testCaseIds,
  projectId,
  targetFolderId,
  isDisabled,
  onCancel,
  onMoved,
  messages,
}: Props) {
  const [isProcessing, setIsProcessing] = useState(false);

  const run = async (action: 'move' | 'duplicate') => {
    if (!targetFolderId) return false;
    setIsProcessing(true);
    try {
      await bulkCases(Number(projectId), action, testCaseIds, targetFolderId);
      return true;
    } catch (error: unknown) {
      logError(`Error running bulk ${action}`, error);
      addToast({ title: 'Error', color: 'danger', description: String((error as Error).message) });
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMove = async () => {
    if (await run('move')) {
      addToast({
        title: 'Success',
        color: 'success',
        description: messages.casesMoved,
      });
      onMoved();
      onCancel();
    }
  };

  const handleClone = async () => {
    if (await run('duplicate')) {
      addToast({ title: 'Success', color: 'success', description: messages.casesCloned });
      onMoved();
      onCancel();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={() => {
        onCancel();
      }}
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">{messages.selectAction}</ModalHeader>
        <ModalBody>
          <p>
            {testCaseIds.length} {messages.casesSelected}
          </p>
        </ModalBody>
        <ModalFooter>
          {isProcessing ? (
            <Spinner />
          ) : (
            <>
              <AsyncButton variant="light" size="sm" onPress={onCancel}>
                {messages.close}
              </AsyncButton>
              <AsyncButton
                color="primary"
                size="sm"
                onPress={handleClone}
                startContent={<Copy size={16} />}
                isDisabled={isDisabled}
              >
                {messages.clone}
              </AsyncButton>
              <AsyncButton
                color="primary"
                size="sm"
                onPress={handleMove}
                startContent={<Forward size={16} />}
                isDisabled={isDisabled}
              >
                {messages.move}
              </AsyncButton>
            </>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
