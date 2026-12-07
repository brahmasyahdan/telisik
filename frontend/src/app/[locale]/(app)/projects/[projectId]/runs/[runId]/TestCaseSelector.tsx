import { useState, useMemo, ReactNode } from 'react';
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Button,
  DropdownTrigger,
  Dropdown,
  DropdownMenu,
  DropdownItem,
  Selection,
  SortDescriptor,
  Chip,
} from '@heroui/react';
import { MoreVertical, CopyPlus, CopyMinus, MessageCircle } from 'lucide-react';
import RunCaseStatus from './RunCaseStatus';
import AssigneePicker from './AssigneePicker';
import { isKeySelected, toggleKey } from '@/utils/selection';
import MobileCardList from '@/components/MobileCardList';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { priorities, testRunCaseStatus } from '@/config/selection';
import type { RunCaseStatusUid } from '@/types/api';
import type { RunCaseRow, RunMessages } from '@/types/run';
import type { PriorityMessages } from '@/types/priority';
import TestCasePriority from '@/components/TestCasePriority';
import type { TestRunCaseStatusMessages } from '@/types/status';
import type { MemberType } from '@/types/user';

type Props = {
  projectId: string;
  runId: string;
  locale: string;
  rows: RunCaseRow[];
  canReport: boolean;
  canManage: boolean;
  members: MemberType[];
  selectedKeys: Selection;
  onSelectionChange: (keys: Selection) => void;
  onChangeStatus: (row: RunCaseRow, status: RunCaseStatusUid) => void;
  onIncludeCase: (caseId: number, include: boolean) => void;
  onAssignCase: (runCaseId: number, userId: number | null) => void;
  messages: RunMessages;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  priorityMessages: PriorityMessages;
};

const statusOrder = (uid: string | undefined) => testRunCaseStatus.findIndex((s) => s.uid === uid);
const priorityOrder = (uid: string) => priorities.findIndex((p) => p.uid === uid);

export default function TestCaseSelector({
  projectId,
  runId,
  locale,
  rows,
  canReport,
  canManage,
  members,
  selectedKeys,
  onSelectionChange,
  onChangeStatus,
  onIncludeCase,
  onAssignCase,
  messages,
  testRunCaseStatusMessages,
  priorityMessages,
}: Props) {
  const headerColumns = [
    { name: messages.id, uid: 'id', sortable: true },
    { name: messages.title, uid: 'title', sortable: true },
    { name: messages.priority, uid: 'priority', sortable: true },
    { name: messages.tags, uid: 'tags', sortable: false },
    { name: messages.status, uid: 'status', sortable: true },
    { name: messages.assignee, uid: 'assignee', sortable: true },
    { name: messages.comments, uid: 'comments', sortable: false },
    { name: messages.actions, uid: 'actions' },
  ];

  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({ column: 'id', direction: 'ascending' });

  const sortedRows = useMemo(() => {
    const key = (row: RunCaseRow): number | string => {
      switch (sortDescriptor.column) {
        case 'title':
          return row.testCase.title.toLowerCase();
        case 'priority':
          return priorityOrder(row.testCase.priority);
        case 'status':
          return row.isIncluded ? statusOrder(row.runCase?.status ?? 'untested') : -1;
        case 'assignee':
          return row.runCase?.assignee?.name?.toLowerCase() ?? '';
        default:
          return row.testCase.id;
      }
    };
    return [...rows].sort((a, b) => {
      const first = key(a);
      const second = key(b);
      const cmp = first < second ? -1 : first > second ? 1 : 0;
      return sortDescriptor.direction === 'descending' ? -cmp : cmp;
    });
  }, [sortDescriptor, rows]);

  const mutedClass = 'text-neutral-300 dark:text-neutral-600';

  const renderCell = (row: RunCaseRow, columnKey: string): ReactNode => {
    const { testCase, runCase, isIncluded } = row;
    // Run case yang sudah tersimpan dan masih termasuk: bisa dieksekusi / dibuka detailnya.
    const persisted = isIncluded && runCase ? runCase : null;

    switch (columnKey) {
      case 'id':
        return <span className={isIncluded ? '' : mutedClass}>{testCase.id}</span>;
      case 'title':
        return persisted ? (
          <Link
            href={`/projects/${projectId}/runs/${runId}/cases/${persisted.id}`}
            locale={locale}
            className={`${NextUiLinkClasses} block max-w-64 truncate`}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {testCase.title}
          </Link>
        ) : (
          <span className={`block max-w-64 truncate ${isIncluded ? '' : mutedClass}`}>{testCase.title}</span>
        );
      case 'priority':
        return (
          <div className={isIncluded ? '' : mutedClass}>
            <TestCasePriority priorityValue={testCase.priority} priorityMessages={priorityMessages} />
          </div>
        );
      case 'tags':
        return (
          <div className={`flex gap-1 flex-wrap ${isIncluded ? '' : mutedClass}`}>
            {(testCase.tags ?? []).length > 0 ? (
              (testCase.tags ?? []).map((tag) => (
                <Chip key={tag.id} size="sm" variant="flat">
                  {tag.name}
                </Chip>
              ))
            ) : (
              <span>-</span>
            )}
          </div>
        );
      case 'status': {
        if (!isIncluded) return <span className={mutedClass}>-</span>;
        const current = persisted?.status ?? 'untested';
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button
                isIconOnly
                radius="full"
                size="sm"
                variant="light"
                title={testRunCaseStatusMessages[current]}
                aria-label={testRunCaseStatusMessages[current]}
              >
                <RunCaseStatus uid={current} />
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="run case status"
              disabledKeys={canReport ? [] : testRunCaseStatus.map((s) => s.uid)}
            >
              {testRunCaseStatus.map((status) => (
                <DropdownItem
                  key={status.uid}
                  startContent={<RunCaseStatus uid={status.uid} />}
                  onPress={() => onChangeStatus(row, status.uid)}
                >
                  {testRunCaseStatusMessages[status.uid]}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        );
      }
      case 'assignee':
        if (!persisted) return <span className={mutedClass}>-</span>;
        return (
          <AssigneePicker
            isAvatarOnly={true}
            assigneeUserId={persisted.assignee?.id ?? null}
            members={members}
            isDisabled={!canManage}
            unassignedLabel={messages.unassigned}
            searchPlaceholder={messages.searchAssignee}
            onAssign={(userId) => onAssignCase(persisted.id, userId)}
          />
        );
      case 'comments': {
        const count = persisted?.comments_count ?? 0;
        return persisted && count > 0 ? (
          <Link
            href={`/projects/${projectId}/runs/${runId}/cases/${persisted.id}?tab=comments`}
            locale={locale}
            className="flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <MessageCircle size={16} />
            <span>{count}</span>
          </Link>
        ) : (
          <span className="text-default-400">-</span>
        );
      }
      case 'actions':
        return (
          <Dropdown>
            <DropdownTrigger>
              <Button isIconOnly radius="full" size="sm" variant="light" aria-label={messages.actions}>
                <MoreVertical size={16} />
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="include or exclude actions"
              disabledKeys={!canReport ? ['include', 'exclude'] : isIncluded ? ['include'] : ['exclude']}
            >
              <DropdownItem
                key="include"
                startContent={<CopyPlus size={16} />}
                onPress={() => onIncludeCase(testCase.id, true)}
              >
                {messages.includeInRun}
              </DropdownItem>
              <DropdownItem
                key="exclude"
                startContent={<CopyMinus size={16} />}
                onPress={() => onIncludeCase(testCase.id, false)}
              >
                {messages.excludeFromRun}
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
        items={sortedRows}
        getKey={(row) => row.testCase.id}
        columns={headerColumns}
        renderCell={renderCell}
        titleKey="title"
        leadKeys={['id']}
        actionsKey="actions"
        ariaLabel="Test cases in run"
        emptyContent={messages.noCasesFound}
        selection={{
          isSelected: (row) => isKeySelected(selectedKeys, row.testCase.id),
          onToggle: (row, selected) =>
            onSelectionChange(
              toggleKey(
                selectedKeys,
                row.testCase.id,
                selected,
                sortedRows.map((r) => r.testCase.id)
              )
            ),
          label: (row) => row.testCase.title,
        }}
      />
      <div className="hidden md:block">
        <Table
          isCompact
          removeWrapper
          aria-label="Test cases in run"
          classNames={classNames}
          selectedKeys={selectedKeys}
          selectionMode="multiple"
          sortDescriptor={sortDescriptor}
          onSelectionChange={onSelectionChange}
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
          <TableBody emptyContent={messages.noCasesFound}>
            {sortedRows.map((row) => (
              <TableRow key={row.testCase.id}>
                {headerColumns.map((column) => (
                  <TableCell key={column.uid}>{renderCell(row, column.uid)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
