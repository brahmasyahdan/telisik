'use client';
import { ReactNode, useMemo } from 'react';
import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tooltip,
} from '@heroui/react';
import { MoreVertical, Timer } from 'lucide-react';
import dayjs from 'dayjs';
import { SessionStatusChip } from './SessionChips';
import { formatDuration } from './sessionState';
import MobileCardList from '@/components/MobileCardList';
import UserAvatar from '@/components/UserAvatar';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import type { ApiSession } from '@/types/api';
import type { SessionStatusMessages, SessionsMessages } from '@/types/session';

type Props = {
  isLoading?: boolean;
  projectId: string;
  locale: string;
  sessions: ApiSession[];
  canDelete: (session: ApiSession) => boolean;
  onDelete: (sessionId: number) => void;
  messages: SessionsMessages;
  statusMessages: SessionStatusMessages;
};

export default function SessionsTable({
  isLoading = false,
  projectId,
  locale,
  sessions,
  canDelete,
  onDelete,
  messages,
  statusMessages,
}: Props) {
  const columns = [
    { name: messages.title, uid: 'title' },
    { name: messages.status, uid: 'status' },
    { name: messages.duration, uid: 'duration' },
    { name: messages.testers, uid: 'testers' },
    { name: messages.findings, uid: 'entries' },
    { name: messages.bugs, uid: 'bugs' },
    { name: messages.lastUpdate, uid: 'updated_at' },
    { name: messages.actions, uid: 'actions' },
  ];

  const renderCell = (session: ApiSession, columnKey: string): ReactNode => {
    switch (columnKey) {
      case 'title':
        return (
          <div className="min-w-48 max-w-md">
            <Link
              href={`/projects/${projectId}/sessions/${session.id}`}
              locale={locale}
              className={`${NextUiLinkClasses} block truncate`}
            >
              {session.title}
            </Link>
            <p className="truncate text-xs text-default-500" title={session.charter}>
              {session.charter}
            </p>
          </div>
        );
      case 'status':
        return <SessionStatusChip status={session.status} messages={statusMessages} />;
      case 'duration':
        return (
          <span className="flex items-center gap-1 whitespace-nowrap text-sm">
            {session.is_running && <Timer size={14} className="text-primary" aria-label={messages.running} />}
            {formatDuration(session.elapsed_seconds)}
            <span className="text-default-400">/ {formatDuration(session.timebox_minutes * 60)}</span>
          </span>
        );
      case 'testers':
        return (
          <div className="flex items-center">
            {(session.testers ?? []).slice(0, 4).map((tester) => (
              <Tooltip key={tester.id} content={tester.name}>
                <span className="-ms-1.5 first:ms-0 flex rounded-full ring-2 ring-background">
                  <UserAvatar size={24} username={tester.name} avatarUrl={tester.avatar_url} />
                </span>
              </Tooltip>
            ))}
            {(session.testers?.length ?? 0) > 4 && (
              <span className="ms-1 text-xs text-default-500">+{(session.testers?.length ?? 0) - 4}</span>
            )}
          </div>
        );
      case 'entries':
        return <span>{session.entries_count ?? 0}</span>;
      case 'bugs':
        return <span>{session.bugs_count ?? 0}</span>;
      case 'updated_at':
        return <span>{session.updated_at ? dayjs(session.updated_at).format('YYYY/MM/DD HH:mm') : '-'}</span>;
      case 'actions':
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button isIconOnly radius="full" size="sm" variant="light" aria-label={messages.actions}>
                <MoreVertical size={16} />
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label={messages.actions} disabledKeys={canDelete(session) ? [] : ['delete']}>
              <DropdownItem key="delete" className="text-danger" onPress={() => onDelete(session.id)}>
                {messages.deleteSession}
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
        items={sessions}
        getKey={(item) => item.id}
        columns={columns}
        renderCell={renderCell}
        titleKey="title"
        actionsKey="actions"
        ariaLabel={messages.sessionList}
        isLoading={isLoading}
        emptyContent={messages.noSessionsFound}
      />
      <div className="hidden md:block">
        <Table isCompact aria-label={messages.sessionList} classNames={classNames}>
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
            emptyContent={isLoading ? ' ' : messages.noSessionsFound}
            items={sessions}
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
