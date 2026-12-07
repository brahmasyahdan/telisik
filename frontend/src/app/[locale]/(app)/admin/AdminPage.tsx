'use client';
import { useState, useEffect, useContext } from 'react';
import { addToast } from '@heroui/react';
import UsersTable from './UsersTable';
import PasswordResetDialog from './PasswordResetDialog';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { UserType, AdminMessages } from '@/types/user';
import { TokenContext } from '@/utils/TokenProvider';
import { useRouter } from '@/src/i18n/routing';
import { LocaleCodeType } from '@/types/locale';
import { fetchAdminUsers, updateAdminUser, resetUserPassword } from '@/lib/api/users';
import { isApiError } from '@/lib/api/client';
import { logError } from '@/utils/errorHandler';

type Props = {
  messages: AdminMessages;
  locale: LocaleCodeType;
};

export default function AdminPage({ messages, locale }: Props) {
  const router = useRouter();
  const tokenContext = useContext(TokenContext);
  const [users, setUsers] = useState<UserType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [myself, setMyself] = useState<UserType | null>(null);

  // Quit confirm dialog
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
  const closeConfirmDialog = () => {
    setIsConfirmDialogOpen(false);
  };

  const isAdmin = tokenContext.isAdmin();
  const currentUser = tokenContext.token.user;

  useEffect(() => {
    async function fetchDataEffect() {
      if (!isAdmin) {
        return;
      }

      try {
        const res = await fetchAdminUsers({ per_page: 100 });
        setUsers(res.data);

        if (currentUser) {
          setMyself(currentUser);
        }
      } catch (error: unknown) {
        logError('Error fetching users:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchDataEffect();
  }, [isAdmin, currentUser]);

  const handleChangeRole = async (userEdit: UserType, isAdmin: boolean) => {
    try {
      const updated = await updateAdminUser(userEdit.id, { is_admin: isAdmin });
      addToast({
        title: 'Success',
        color: 'success',
        description: messages.roleChanged,
      });
      setUsers((prevUsers) => prevUsers.map((user) => (user.id === updated.id ? updated : user)));
    } catch (error: unknown) {
      logError('Error changing role', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) && error.fieldError('is_admin') ? messages.atLeast : String(error),
      });
    }
  };

  const onQuitConfirm = async () => {
    if (!myself) return;

    try {
      const updated = await updateAdminUser(myself.id, { is_admin: false });
      tokenContext.updateUser(updated);
      addToast({
        title: 'Success',
        color: 'success',
        description: messages.lostAdminAuth,
      });
      router.push(`/`, { locale: locale });
    } catch {
      setIsConfirmDialogOpen(false);
      addToast({
        title: 'Error',
        color: 'danger',
        description: messages.atLeast,
      });
    }
  };

  // Reset password dialog state
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<UserType | null>(null);

  const openResetDialog = (user: UserType) => {
    setResetTarget(user);
    setIsResetDialogOpen(true);
  };

  const onReset = async (newPassword: string) => {
    setIsResetDialogOpen(false);
    if (!resetTarget) return;

    try {
      await resetUserPassword(resetTarget.id, newPassword);
      addToast({ title: 'Success', color: 'success', description: 'Password updated' });
      setResetTarget(null);
    } catch (error: unknown) {
      logError('Failed to reset password', error);
    }
  };

  return (
    <>
      <div className="container mx-auto max-w-3xl pt-16 px-4 sm:px-6 flex-grow">
        <div className="w-full p-3 flex items-center justify-between">
          <h3 className="font-bold">{messages.userManagement}</h3>
        </div>

        <UsersTable
          isLoading={isLoading}
          users={users}
          myself={myself}
          onChangeRole={handleChangeRole}
          openResetDialog={openResetDialog}
          messages={messages}
        />
        <AsyncButton className="mt-4" color="danger" variant="bordered" onPress={() => setIsConfirmDialogOpen(true)}>
          {messages.quitAdmin}
        </AsyncButton>
      </div>

      <DeleteConfirmDialog
        isOpen={isConfirmDialogOpen}
        onCancel={closeConfirmDialog}
        onConfirm={onQuitConfirm}
        closeText={messages.close}
        confirmText={messages.quitConfirm}
        deleteText={messages.quit}
      />

      <PasswordResetDialog
        isOpen={isResetDialogOpen}
        onCancel={() => setIsResetDialogOpen(false)}
        onReset={onReset}
        messages={messages}
      />
    </>
  );
}
