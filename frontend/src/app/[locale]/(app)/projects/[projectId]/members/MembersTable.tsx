import { useState, useMemo, ReactNode } from 'react';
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
import { ChevronDown } from 'lucide-react';
import MobileCardList from '@/components/MobileCardList';
import AsyncButton from '@/components/AsyncButton';
import { MemberType } from '@/types/user';
import type { MemberRoleUid } from '@/types/base';
import { memberRoles } from '@/config/selection';
import { MembersMessages } from '@/types/member';
import UserAvatar from '@/components/UserAvatar';

type Props = {
  /** Data sedang dimuat: tampilkan spinner, bukan pesan kosong. */
  isLoading?: boolean;
  members: MemberType[];
  isDisabled: boolean;
  onChangeRole: (member: MemberType, role: MemberRoleUid) => void;
  onDeleteMember: (memberId: number) => void;
  messages: MembersMessages;
};

export default function MembersTable({
  isLoading = false,
  members,
  isDisabled,
  onChangeRole,
  onDeleteMember,
  messages,
}: Props) {
  const headerColumns = [
    { name: messages.avatar, uid: 'avatar' },
    { name: messages.email, uid: 'email', sortable: true },
    { name: messages.username, uid: 'username', sortable: true },
    { name: messages.role, uid: 'role', sortable: true },
    { name: messages.delete, uid: 'delete' },
  ];

  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: 'role',
    direction: 'ascending',
  });

  const sortedItems = useMemo(() => {
    return [...members].sort((a: MemberType, b: MemberType) => {
      const valueOf = (m: MemberType) => {
        switch (sortDescriptor.column) {
          case 'email':
            return m.user?.email ?? '';
          case 'username':
            return m.user?.name ?? '';
          case 'role':
            return String(memberRoles.findIndex((r) => r.uid === m.role));
          default:
            return String(m.id);
        }
      };
      const first = valueOf(a);
      const second = valueOf(b);
      const cmp = first < second ? -1 : first > second ? 1 : 0;

      return sortDescriptor.direction === 'descending' ? -cmp : cmp;
    });
  }, [sortDescriptor, members]);

  const renderCell = (member: MemberType, columnKey: string) => {
    const isOwner = member.is_owner === true;

    switch (columnKey) {
      case 'avatar':
        return <UserAvatar size={24} username={member.user?.name} avatarUrl={member.user?.avatar_url} />;
      case 'email':
        return member.user?.email ?? '—';
      case 'username':
        return member.user?.name;
      case 'role':
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                isDisabled={isDisabled || isOwner}
                variant="light"
                endContent={<ChevronDown size={16} />}
              >
                <span className="w-12">{messages[member.role]}</span>
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label="member role actions">
              {memberRoles.map((role) => (
                <DropdownItem key={role.uid} onPress={() => onChangeRole(member, role.uid)}>
                  {messages[role.uid]}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        );
      case 'delete':
        return (
          <AsyncButton
            size="sm"
            isDisabled={isDisabled || isOwner}
            color="danger"
            variant="light"
            onPress={() => onDeleteMember(member.id)}
          >
            {messages.deleteMember}
          </AsyncButton>
        );
      default:
        return null;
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
        titleKey="username"
        leadKeys={['avatar']}
        actionsKey="delete"
        ariaLabel="Members"
        isLoading={isLoading}
        emptyContent={messages.noMembersFound}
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
            emptyContent={isLoading ? ' ' : messages.noMembersFound}
            items={sortedItems}
          >
            {(item) => (
              <TableRow key={item.id}>
                {(columnKey) => <TableCell>{renderCell(item, columnKey as string) as ReactNode}</TableCell>}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
