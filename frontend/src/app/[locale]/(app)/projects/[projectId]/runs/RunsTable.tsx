import { useMemo, ReactNode } from 'react';
import {
  Spinner,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Button,
  Chip,
  DropdownTrigger,
  Dropdown,
  DropdownMenu,
  DropdownItem,
} from '@heroui/react';
import { MoreVertical } from 'lucide-react';
import dayjs from 'dayjs';
import MobileCardList from '@/components/MobileCardList';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import RunProgressBar from '@/components/RunProgressBar';
import { testRunStatus, findByUid } from '@/config/selection';
import type { ApiTestRun } from '@/types/api';
import type { RunsMessages } from '@/types/run';
import type { RunStatusMessages, TestRunCaseStatusMessages } from '@/types/status';
import { LocaleCodeType } from '@/types/locale';

type Props = {
  /** Data sedang dimuat: tampilkan spinner, bukan pesan kosong. */
  isLoading?: boolean;
  projectId: string;
  isDisabled: boolean;
  runs: ApiTestRun[];
  onDeleteRun: (runId: number) => void;
  messages: RunsMessages;
  runStatusMessages: RunStatusMessages;
  runCaseStatusMessages: TestRunCaseStatusMessages;
  locale: LocaleCodeType;
};

export default function RunsTable({
  isLoading = false,
  projectId,
  isDisabled,
  runs,
  onDeleteRun,
  messages,
  runStatusMessages,
  runCaseStatusMessages,
  locale,
}: Props) {
  const headerColumns = [
    { name: messages.id, uid: 'id' },
    { name: messages.name, uid: 'name' },
    { name: messages.status, uid: 'status' },
    { name: messages.progress, uid: 'progress' },
    { name: messages.dueDate, uid: 'due_date' },
    { name: messages.lastUpdate, uid: 'updated_at' },
    { name: messages.actions, uid: 'actions' },
  ];

  const renderCell = (run: ApiTestRun, columnKey: string): ReactNode => {
    switch (columnKey) {
      case 'id':
        return <span>{run.id}</span>;
      case 'name':
        return (
          <Link
            href={`/projects/${projectId}/runs/${run.id}`}
            locale={locale}
            className={`${NextUiLinkClasses} block max-w-xs truncate`}
          >
            {run.name}
          </Link>
        );
      case 'status':
        return (
          <Chip size="sm" variant="flat" color={findByUid(testRunStatus, run.status)?.color ?? 'default'}>
            {runStatusMessages[run.status]}
          </Chip>
        );
      case 'progress':
        return (
          <div className="flex items-center gap-2 min-w-40">
            <RunProgressBar progress={run.progress} statusMessages={runCaseStatusMessages} />
            <span className="text-xs text-default-500 whitespace-nowrap">
              {run.progress.executed}/{run.progress.total}
            </span>
          </div>
        );
      case 'due_date':
        return <span>{run.due_date ? dayjs(run.due_date).format('YYYY/MM/DD') : '-'}</span>;
      case 'updated_at':
        return <span>{run.updated_at ? dayjs(run.updated_at).format('YYYY/MM/DD HH:mm') : '-'}</span>;
      case 'actions':
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button isIconOnly radius="full" size="sm" variant="light" aria-label={messages.actions}>
                <MoreVertical size={16} />
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label="run actions" disabledKeys={isDisabled ? ['delete'] : []}>
              <DropdownItem className="text-danger" key="delete" onPress={() => onDeleteRun(run.id)}>
                {messages.deleteRun}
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
        items={runs}
        getKey={(item) => item.id}
        columns={headerColumns}
        renderCell={(item, key) => renderCell(item, key) as ReactNode}
        titleKey="name"
        leadKeys={['id']}
        actionsKey="actions"
        ariaLabel="Runs"
        isLoading={isLoading}
        emptyContent={messages.noRunsFound}
      />
      <div className="hidden md:block">
        <Table isCompact aria-label="Runs table" classNames={classNames}>
          <TableHeader columns={headerColumns}>
            {(column) => (
              <TableColumn key={column.uid} align={column.uid === 'actions' ? 'center' : 'start'}>
                {column.name}
              </TableColumn>
            )}
          </TableHeader>
          <TableBody
            isLoading={isLoading}
            loadingContent={<Spinner />}
            emptyContent={isLoading ? ' ' : messages.noRunsFound}
            items={runs}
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
