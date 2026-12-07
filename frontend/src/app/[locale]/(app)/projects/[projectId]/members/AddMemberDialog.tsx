'use client';
import { useState, useEffect, useContext } from 'react';
import { Input, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@heroui/react';
import CandidatesTable from './CandidatesTable';
import AsyncButton from '@/components/AsyncButton';
import { TokenContext } from '@/utils/TokenProvider';
import { UserType } from '@/types/user';
import { searchMemberCandidates } from '@/lib/api/projects';
import { MembersMessages } from '@/types/member';
import { logError } from '@/utils/errorHandler';

type Props = {
  isOpen: boolean;
  projectId: string;
  onCancel: () => void;
  onAddMember: (memberAdded: UserType) => void;
  messages: MembersMessages;
};

export default function AddMemberDialog({ isOpen, projectId, onCancel, onAddMember, messages }: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const [searchText, setSearchText] = useState('');
  const [candidates, setCandidates] = useState<UserType[]>([]);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchText), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    async function fetchDataEffect() {
      if (debouncedSearch.trim().length < 2) {
        setCandidates([]);
        return;
      }

      if (!isSignedIn) {
        return;
      }

      try {
        setCandidates(await searchMemberCandidates(Number(projectId), debouncedSearch.trim()));
      } catch (error: unknown) {
        logError('Error fetching data:', error);
      }
    }

    fetchDataEffect();
  }, [isSignedIn, projectId, debouncedSearch]);

  const handleExit = () => {
    setSearchText('');
    setCandidates([]);
    onCancel();
  };

  const handleAdd = (userAdded: UserType) => {
    onAddMember(userAdded);
    handleExit();
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={() => {
        handleExit();
      }}
      size="2xl"
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">{messages.addMember}</ModalHeader>
        <ModalBody>
          <Input
            type="text"
            label={messages.userNameOrEmail}
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
            }}
          />
          <CandidatesTable candidates={candidates} onAddPress={handleAdd} messages={messages} />
        </ModalBody>
        <ModalFooter>
          <AsyncButton variant="light" onPress={handleExit}>
            {messages.close}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
