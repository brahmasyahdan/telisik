import type { ReactNode } from 'react';
import { useState, useMemo } from 'react';
import {
  Spinner,
  Button,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  SortDescriptor,
  DropdownTrigger,
  Dropdown,
  DropdownMenu,
  DropdownItem,
} from '@heroui/react';
import { ChevronDown, MoreVertical } from 'lucide-react';
import MobileCardList from '@/components/MobileCardList';
import { UserType, AdminMessages } from '@/types/user';
import { roles } from '@/config/selection';
import type { GlobalRoleType } from '@/types/base';
import UserAvatar from '@/components/UserAvatar';

type Props = {
  /** Data sedang dimuat: tampilkan spinner, bukan pesan kosong. */
  isLoading?: boolean;
  users: UserType[];
  myself: UserType | null;
  onChangeRole: (userEdit: UserType, isAdmin: boolean) => void;
  openResetDialog: (user: UserType) => void;
  messages: AdminMessages;
};

export default function UsersTable({
  isLoading = false,
  users,
  myself,
  onChangeRole,
  openResetDialog,
  messages,
}: Props) {
  const headerColumns = [
    { name: messages.avatar, uid: 'avatar', sortable: false },
    { name: messages.id, uid: 'id', sortable: true },
    { name: messages.email, uid: 'email', sortable: true },
    { name: messages.username, uid: 'name', sortable: true },
    { name: messages.role, uid: 'is_admin', sortable: true },
    { name: '', uid: 'actions', sortable: false },
  ];

  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: 'id',
    direction: 'ascending',
  });

  const sortedItems = useMemo(() => {
    return [...users].sort((a: UserType, b: UserType) => {
      const first = String(a[sortDescriptor.column as keyof UserType] ?? '');
      const second = String(b[sortDescriptor.column as keyof UserType] ?? '');
      const cmp = first < second ? -1 : first > second ? 1 : 0;

      return sortDescriptor.direction === 'descending' ? -cmp : cmp;
    });
  }, [sortDescriptor, users]);

  const isMyself = (myself: UserType | null, user: UserType) => {
    if (myself && myself.id === user.id) {
      return true;
    } else {
      return false;
    }
  };

  const renderCell = (user: UserType, columnKey: string) => {
    const cellValue = user[columnKey as keyof UserType];

    switch (columnKey) {
      case 'avatar':
        return <UserAvatar size={24} username={user.name} avatarUrl={user.avatar_url} />;
      case 'id':
        return <span>{cellValue}</span>;
      case 'email':
        return cellValue;
      case 'name':
        return cellValue;
      case 'is_admin': {
        const roleUid: GlobalRoleType['uid'] = user.is_admin ? 'administrator' : 'user';
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                isDisabled={isMyself(myself, user)}
                variant="light"
                endContent={<ChevronDown size={16} />}
              >
                <span className="w-20">{messages[roleUid]}</span>
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label="global role actions">
              {roles.map((role) => (
                <DropdownItem key={role.uid} onPress={() => onChangeRole(user, role.uid === 'administrator')}>
                  {messages[role.uid]}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        );
      }

      case 'actions':
        return (
          !isMyself(myself, user) && (
            <Dropdown>
              <DropdownTrigger>
                <Button isIconOnly size="sm" className="bg-transparent rounded-full">
                  <MoreVertical size={16} />
                </Button>
              </DropdownTrigger>
              <DropdownMenu aria-label="Static Actions">
                <DropdownItem key="edit" onPress={() => openResetDialog(user)}>
                  {messages.resetPassword}
                </DropdownItem>
              </DropdownMenu>
            </Dropdown>
          )
        );

      default:
        return cellValue as React.ReactNode;
    }
  };

  const classNames = useMemo(
    () => ({
      wrapper: ['max-w-3xl', 'overflow-x-auto'],
      th: ['bg-transparent', 'text-default-500', 'border-b', 'border-divider'],
      td: [
        // changing the rows border radius
        // first
        'group-data-[first=true]:first:before:rounded-none',
        'group-data-[first=true]:last:before:rounded-none',
        // middle
        'group-data-[middle=true]:before:rounded-none',
        // last
        'group-data-[last=true]:first:before:rounded-none',
        'group-data-[last=true]:last:before:rounded-none',
      ],
    }),
    []
  );

  return (
    <>
      <MobileCardList
        items={sortedItems}
        getKey={(item) => item.id}
        columns={headerColumns}
        renderCell={(item, key) => renderCell(item, key) as ReactNode}
        titleKey="name"
        leadKeys={['avatar']}
        actionsKey="actions"
        ariaLabel="Users"
        isLoading={isLoading}
        emptyContent={messages.noUsersFound}
      />
      <div className="hidden md:block">
        <Table
          isCompact
          aria-label="Users table"
          classNames={classNames}
          sortDescriptor={sortDescriptor}
          onSortChange={setSortDescriptor}
        >
          <TableHeader columns={headerColumns}>
            {(column) => (
              <TableColumn
                key={column.uid}
                align={column.uid === 'actions' ? 'center' : 'start'}
                allowsSorting={column.sortable}
              >
                {column.name}
              </TableColumn>
            )}
          </TableHeader>
          <TableBody
            isLoading={isLoading}
            loadingContent={<Spinner />}
            emptyContent={isLoading ? ' ' : messages.noUsersFound}
            items={sortedItems}
          >
            {(item) => (
              <TableRow key={item.id}>
                {(columnKey) => <TableCell>{renderCell(item, columnKey as string)}</TableCell>}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
