import { ReactNode, useMemo } from 'react';
import {
  Spinner,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Tooltip,
} from '@heroui/react';
import { Globe, MoreVertical, Paperclip, MessageSquare } from 'lucide-react';
import dayjs from 'dayjs';
import MobileCardList from '@/components/MobileCardList';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { BugSeverityChip, BugStatusChip } from '@/components/BugChips';
import TestCasePriority from '@/components/TestCasePriority';
import UserAvatar from '@/components/UserAvatar';
import type { ApiBug } from '@/types/api';
import type { BugsMessages, BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { PriorityMessages } from '@/types/priority';

type Props = {
  /** Data sedang dimuat: tampilkan spinner, bukan pesan kosong. */
  isLoading?: boolean;
  projectId: string;
  locale: string;
  bugs: ApiBug[];
  canDelete: (bug: ApiBug) => boolean;
  onDeleteBug: (bugId: number) => void;
  messages: BugsMessages;
  severityMessages: BugSeverityMessages;
  statusMessages: BugStatusMessages;
  priorityMessages: PriorityMessages;
};

export default function BugsTable({
  isLoading = false,
  projectId,
  locale,
  bugs,
  canDelete,
  onDeleteBug,
  messages,
  severityMessages,
  statusMessages,
  priorityMessages,
}: Props) {
  const columns = [
    { name: '#', uid: 'number' },
    { name: messages.title, uid: 'title' },
    { name: messages.severity, uid: 'severity' },
    { name: messages.status, uid: 'status' },
    { name: messages.priority, uid: 'priority' },
    { name: messages.assignee, uid: 'assignee' },
    { name: messages.lastUpdate, uid: 'updated_at' },
    { name: messages.actions, uid: 'actions' },
  ];

  const renderCell = (bug: ApiBug, columnKey: string): ReactNode => {
    switch (columnKey) {
      case 'number':
        return <span className="text-default-500">#{bug.number}</span>;
      case 'title':
        return (
          <div className="flex items-center gap-2 min-w-48 max-w-md">
            <Link
              href={`/projects/${projectId}/bugs/${bug.id}`}
              locale={locale}
              className={`${NextUiLinkClasses} truncate`}
            >
              {bug.title}
            </Link>
            {bug.is_public && (
              <Tooltip content={messages.public}>
                <Globe size={14} className="shrink-0 text-default-500" aria-label={messages.public} />
              </Tooltip>
            )}
            {(bug.attachments_count ?? 0) > 0 && (
              <span className="flex items-center gap-0.5 text-xs text-default-400">
                <Paperclip size={12} />
                {bug.attachments_count}
              </span>
            )}
            {(bug.comments_count ?? 0) > 0 && (
              <span className="flex items-center gap-0.5 text-xs text-default-400">
                <MessageSquare size={12} />
                {bug.comments_count}
              </span>
            )}
          </div>
        );
      case 'severity':
        return <BugSeverityChip severity={bug.severity} messages={severityMessages} />;
      case 'status':
        return <BugStatusChip status={bug.status} messages={statusMessages} />;
      case 'priority':
        return <TestCasePriority priorityValue={bug.priority} priorityMessages={priorityMessages} />;
      case 'assignee':
        return bug.assignee ? (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <UserAvatar size={20} username={bug.assignee.name} avatarUrl={bug.assignee.avatar_url} />
            <span className="truncate max-w-32">{bug.assignee.name}</span>
          </div>
        ) : (
          <span className="text-default-400">-</span>
        );
      case 'updated_at':
        return (
          <span className="whitespace-nowrap">
            {bug.updated_at ? dayjs(bug.updated_at).format('YYYY/MM/DD HH:mm') : '-'}
          </span>
        );
      case 'actions':
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button isIconOnly radius="full" size="sm" variant="light" aria-label={messages.actions}>
                <MoreVertical size={16} />
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label="bug actions" disabledKeys={canDelete(bug) ? [] : ['delete']}>
              <DropdownItem className="text-danger" key="delete" onPress={() => onDeleteBug(bug.id)}>
                {messages.deleteBug}
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
        );
      default:
        return null;
    }
  };

  const classNames = useMemo(
    () => ({
      wrapper: 'overflow-x-auto',
      th: ['bg-transparent', 'text-default-500', 'border-b', 'border-divider'],
      td: [
        'group-data-[first=true]:first:before:rounded-none',
        'group-data-[first=true]:last:before:rounded-none',
        'group-data-[middle=true]:before:rounded-none',
        'group-data-[last=true]:first:before:rounded-none',
        'group-data-[last=true]:last:before:rounded-none',
      ],
    }),
    []
  );

  return (
    <>
      <MobileCardList
        items={bugs}
        getKey={(item) => item.id}
        columns={columns}
        renderCell={(item, key) => renderCell(item, key) as ReactNode}
        titleKey="title"
        leadKeys={['number']}
        actionsKey="actions"
        ariaLabel="Bugs"
        isLoading={isLoading}
        emptyContent={messages.noBugsFound}
      />
      <div className="hidden md:block">
        <Table isCompact aria-label="Bugs table" classNames={classNames}>
          <TableHeader columns={columns}>
            {(column) => (
              <TableColumn key={column.uid} align={column.uid === 'actions' ? 'center' : 'start'}>
                {column.name}
              </TableColumn>
            )}
          </TableHeader>
          <TableBody
            isLoading={isLoading}
            loadingContent={<Spinner />}
            emptyContent={isLoading ? ' ' : messages.noBugsFound}
            items={bugs}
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
