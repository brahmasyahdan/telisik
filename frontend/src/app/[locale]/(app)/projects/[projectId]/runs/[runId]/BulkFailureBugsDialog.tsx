'use client';
import { useEffect, useState } from 'react';
import { Checkbox, CheckboxGroup, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react';
import { Bug } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import type { ApiTestRunCase } from '@/types/api';
import type { BugLinkMessages } from '@/types/bugLink';

type Props = {
  isOpen: boolean;
  /** Run case Failed yang belum punya bug. */
  runCases: ApiTestRunCase[];
  messages: BugLinkMessages;
  onClose: () => void;
  onConfirm: (runCaseIds: number[]) => Promise<void>;
};

/** Pilih run case Failed tanpa bug, lalu buat bug (isi otomatis) untuk semuanya sekaligus. */
export default function BulkFailureBugsDialog({ isOpen, runCases, messages, onClose, onConfirm }: Props) {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) setSelected(runCases.map((runCase) => String(runCase.id)));
    // hanya saat dialog dibuka: pilihan awal = semua
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  return (
    <Modal isOpen={isOpen} onOpenChange={(open) => !open && onClose()} size="lg" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader>{messages.bulkTitle}</ModalHeader>
        <ModalBody>
          {runCases.length === 0 ? (
            <p className="text-sm text-default-500">{messages.bulkNone}</p>
          ) : (
            <>
              <p className="text-sm text-default-500">{messages.bulkBody}</p>
              <CheckboxGroup aria-label={messages.bulkTitle} value={selected} onValueChange={setSelected}>
                {runCases.map((runCase) => (
                  <Checkbox key={runCase.id} value={String(runCase.id)}>
                    <span className="text-sm">{runCase.test_case?.title ?? `#${runCase.test_case_id}`}</span>
                  </Checkbox>
                ))}
              </CheckboxGroup>
            </>
          )}
        </ModalBody>
        <ModalFooter>
          <AsyncButton variant="light" onPress={onClose}>
            {messages.cancel}
          </AsyncButton>
          <AsyncButton
            color="danger"
            startContent={<Bug size={16} />}
            isDisabled={selected.length === 0}
            onPress={() => onConfirm(selected.map(Number))}
          >
            {messages.bulkCreate} ({selected.length})
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
