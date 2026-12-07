'use client';
import { useState, useEffect, useContext } from 'react';
import { addToast } from '@heroui/react';
import { Plus } from 'lucide-react';
import MembersTable from './MembersTable';
import AddMemberDialog from './AddMemberDialog';
import AsyncButton from '@/components/AsyncButton';
import { fetchMembers, addMember, removeMember, updateMemberRole } from '@/lib/api/projects';
import { isApiError } from '@/lib/api/client';
import { MemberType, UserType } from '@/types/user';
import { MembersMessages } from '@/types/member';
import type { MemberRoleUid } from '@/types/base';
import { TokenContext } from '@/utils/TokenProvider';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { logError } from '@/utils/errorHandler';

type Props = {
  projectId: string;
  messages: MembersMessages;
};

function toastError(error: unknown) {
  addToast({
    title: 'Error',
    color: 'danger',
    description: isApiError(error) ? (Object.values(error.errors)[0]?.[0] ?? error.message) : String(error),
  });
}

export default function MembersPage({ projectId, messages }: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const numericProjectId = Number(projectId);
  const canManage = context.isAdmin() || context.isProjectManager(numericProjectId);
  const [members, setMembers] = useState<MemberType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    async function fetchDataEffect() {
      if (!isSignedIn) {
        return;
      }

      try {
        setMembers(await fetchMembers(numericProjectId));
      } catch (error: unknown) {
        logError('Error fetching members:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchDataEffect();
  }, [isSignedIn, numericProjectId]);

  const handleAddMember = async (userAdded: UserType, role: MemberRoleUid = 'reporter') => {
    try {
      const newMember = await addMember(numericProjectId, userAdded.id, role);
      setMembers((prev) => [...prev, newMember]);
      addToast({ title: 'Success', color: 'success', description: messages.memberAdded });
    } catch (error: unknown) {
      logError('Error adding member', error);
      toastError(error);
    }

    setIsDialogOpen(false);
  };

  // delete confirm dialog
  const [isDeleteConfirmDialogOpen, setIsDeleteConfirmDialogOpen] = useState(false);
  const [deleteMemberId, setDeleteMemberId] = useState<number | null>(null);
  const closeDeleteConfirmDialog = () => {
    setIsDeleteConfirmDialogOpen(false);
    setDeleteMemberId(null);
  };

  const onDeleteClick = (memberId: number) => {
    setDeleteMemberId(memberId);
    setIsDeleteConfirmDialogOpen(true);
  };

  const onConfirm = async () => {
    if (!deleteMemberId) return;
    try {
      await removeMember(numericProjectId, deleteMemberId);
      setMembers((prev) => prev.filter((member) => member.id !== deleteMemberId));
      addToast({ title: 'Success', color: 'success', description: messages.memberDeleted });
    } catch (error: unknown) {
      logError('Error removing member', error);
      toastError(error);
    } finally {
      closeDeleteConfirmDialog();
    }
  };

  const handleChangeRole = async (member: MemberType, role: MemberRoleUid) => {
    try {
      const updated = await updateMemberRole(numericProjectId, member.id, role);
      setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      addToast({ title: 'Success', color: 'success', description: messages.roleChanged });
    } catch (error: unknown) {
      logError('Error changing member role', error);
      toastError(error);
    }
  };

  return (
    <div className="container mx-auto max-w-3xl pt-6 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex items-center justify-between">
        <h3 className="font-bold">{messages.memberManagement}</h3>
        <AsyncButton
          startContent={<Plus size={16} />}
          size="sm"
          color="primary"
          isDisabled={!canManage}
          onPress={() => setIsDialogOpen(true)}
        >
          {messages.addMember}
        </AsyncButton>
      </div>

      <MembersTable
        isLoading={isLoading}
        members={members}
        isDisabled={!canManage}
        onChangeRole={handleChangeRole}
        onDeleteMember={onDeleteClick}
        messages={messages}
      />

      <AddMemberDialog
        isOpen={isDialogOpen}
        projectId={projectId}
        onCancel={() => setIsDialogOpen(false)}
        onAddMember={handleAddMember}
        messages={messages}
      />

      <DeleteConfirmDialog
        isOpen={isDeleteConfirmDialogOpen}
        onCancel={closeDeleteConfirmDialog}
        onConfirm={onConfirm}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
