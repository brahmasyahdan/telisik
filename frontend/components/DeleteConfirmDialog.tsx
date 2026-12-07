import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@heroui/react';
import AsyncButton from '@/components/AsyncButton';

type Props = {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  closeText: string;
  confirmText: string;
  deleteText: string;
};

export default function DeleteConfirmDialog({
  isOpen,
  onCancel,
  onConfirm,
  closeText,
  confirmText,
  deleteText,
}: Props) {
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={() => {
        onCancel();
      }}
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">{deleteText}</ModalHeader>
        <ModalBody>{confirmText}</ModalBody>
        <ModalFooter>
          <AsyncButton variant="light" onPress={onCancel}>
            {closeText}
          </AsyncButton>
          <AsyncButton color="danger" onPress={() => onConfirm()}>
            {deleteText}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
