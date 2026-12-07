'use client';
import { useEffect, useState } from 'react';
import { Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Spinner } from '@heroui/react';
import { Link2, Search } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { fetchBugs } from '@/lib/api/bugs';
import { logError } from '@/utils/errorHandler';
import type { ApiBug } from '@/types/api';
import type { BugLinkMessages } from '@/types/bugLink';

type Props = {
  isOpen: boolean;
  projectId: number;
  /** Bug yang sudah tertaut (tidak ditampilkan lagi). */
  excludeIds: number[];
  messages: BugLinkMessages;
  onClose: () => void;
  onSelect: (bug: ApiBug) => Promise<void>;
};

/** Cari bug di project lalu pilih satu untuk ditautkan. */
export default function LinkBugDialog({ isOpen, projectId, excludeIds, messages, onClose, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [bugs, setBugs] = useState<ApiBug[] | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setBugs(null);
    const timer = setTimeout(() => {
      fetchBugs(projectId, { q: query.trim() || undefined, per_page: 10, sort: '-updated_at' })
        .then((res) => active && setBugs(res.data))
        .catch((error: unknown) => {
          logError('Error searching bugs', error);
          if (active) setBugs([]);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, projectId, query]);

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  const visible = bugs?.filter((bug) => !excludeIds.includes(bug.id)) ?? null;

  return (
    <Modal isOpen={isOpen} onOpenChange={(open) => !open && onClose()} size="lg" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader>{messages.linkBugTitle}</ModalHeader>
        <ModalBody>
          <Input
            autoFocus
            size="sm"
            variant="bordered"
            value={query}
            onValueChange={setQuery}
            placeholder={messages.searchBug}
            aria-label={messages.searchBug}
            startContent={<Search size={16} className="text-default-400" />}
          />
          {visible === null && (
            <div className="flex justify-center py-6">
              <Spinner size="sm" />
            </div>
          )}
          {visible?.length === 0 && <p className="py-4 text-sm text-default-500">{messages.noBugsFound}</p>}
          <ul className="divide-y divide-default-100">
            {visible?.map((bug) => (
              <li key={bug.id} className="flex items-center gap-2 py-2">
                <span className="text-sm text-default-400">#{bug.number}</span>
                <span className="flex-1 truncate text-sm">{bug.title}</span>
                <AsyncButton
                  size="sm"
                  variant="flat"
                  color="primary"
                  startContent={<Link2 size={14} />}
                  onPress={() => onSelect(bug)}
                >
                  {messages.linkBug}
                </AsyncButton>
              </li>
            ))}
          </ul>
        </ModalBody>
        <ModalFooter>
          <AsyncButton variant="light" onPress={onClose}>
            {messages.cancel}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
