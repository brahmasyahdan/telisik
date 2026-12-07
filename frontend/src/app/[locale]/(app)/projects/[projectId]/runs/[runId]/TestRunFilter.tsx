import { useState, useEffect } from 'react';
import {
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Selection,
  Input,
  addToast,
} from '@heroui/react';
import { SearchIcon, ChevronDown } from 'lucide-react';
import RunCaseStatus from './RunCaseStatus';
import { RunCaseFilter } from './runEditorState';
import AsyncButton from '@/components/AsyncButton';
import { RunMessages } from '@/types/run';
import { testRunCaseStatus } from '@/config/selection';
import type { ApiTag, RunCaseStatusUid } from '@/types/api';
import { fetchTags } from '@/lib/api/tags';
import { logError } from '@/utils/errorHandler';
import { TestRunCaseStatusMessages } from '@/types/status';
import { MemberType } from '@/types/user';

type TestRunFilterProps = {
  messages: RunMessages;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  projectId: string;
  activeFilter: RunCaseFilter;
  members?: MemberType[];
  onFilterChange: (filter: RunCaseFilter) => void;
};

const ASSIGNEE_ME = 'me';
const ASSIGNEE_UNASSIGNED = 'null';

export default function TestRunFilter({
  messages,
  testRunCaseStatusMessages,
  onFilterChange,
  projectId,
  activeFilter,
  members = [],
}: TestRunFilterProps) {
  const [search, setSearch] = useState<string>('');
  const [selectedStatuses, setSelectedStatuses] = useState<Selection>(new Set([]));
  const [selectedTags, setSelectedTags] = useState<Selection>(new Set([]));
  const [selectedAssignee, setSelectedAssignee] = useState<string>('');
  const [tags, setTags] = useState<ApiTag[]>([]);

  useEffect(() => {
    const fetchDataEffect = async () => {
      try {
        setTags(await fetchTags(Number(projectId)));
      } catch (error) {
        logError('Error fetching case tags', error);
        addToast({ title: 'Error', description: 'Error fetching tags', color: 'danger' });
      }
    };
    fetchDataEffect();
  }, [projectId]);

  useEffect(() => {
    setSearch(activeFilter.search);
    setSelectedStatuses(new Set(activeFilter.statuses));
    setSelectedTags(new Set(activeFilter.tagIds.map(String)));
    setSelectedAssignee(activeFilter.assignee);
  }, [activeFilter]);

  const handleStatusSelectionChange = (keys: Selection) => {
    setSelectedStatuses(keys);
  };

  const assigneeLabel = () => {
    if (!selectedAssignee) return messages.selectAssignee;
    if (selectedAssignee === ASSIGNEE_ME) return messages.assignedToMe;
    if (selectedAssignee === ASSIGNEE_UNASSIGNED) return messages.unassigned;
    const m = members.find((m) => String(m.user?.id) === selectedAssignee);
    return m?.user?.name ?? messages.selectAssignee;
  };

  const handleApplyFilter = () => {
    let statuses: RunCaseStatusUid[] = [];
    if (selectedStatuses !== 'all' && selectedStatuses.size > 0) {
      statuses = Array.from(selectedStatuses).map(String) as RunCaseStatusUid[];
    }

    let tagIds: number[] = [];
    if (selectedTags !== 'all' && selectedTags.size > 0) {
      tagIds = Array.from(selectedTags)
        .map((key) => parseInt(key as string))
        .filter((id) => !isNaN(id));
    }

    onFilterChange({ search, statuses, tagIds, assignee: selectedAssignee });
  };

  const handleClearFilter = () => {
    setSearch('');
    setSelectedStatuses(new Set([]));
    setSelectedTags(new Set([]));
    setSelectedAssignee('');
    onFilterChange({ search: '', statuses: [], tagIds: [], assignee: '' });
  };

  return (
    <div className="p-3">
      <div className="mb-3 space-y-1">
        <h3 className="text-default-500 text-small">{messages.caseTitleOrDescription}</h3>
        <Input
          variant="bordered"
          classNames={{
            base: 'max-w-full h-8',
            mainWrapper: 'h-full',
            input: 'text-small',
          }}
          size="sm"
          startContent={<SearchIcon size={18} />}
          type="search"
          value={search}
          onValueChange={setSearch}
          maxLength={100}
        />
      </div>
      <div className="mb-3 flex justify-between gap-2 flex-wrap">
        <div className="flex-col space-y-1">
          <h3 className="text-default-500 text-small">{messages.status}</h3>
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-32" endContent={<ChevronDown size={16} />}>
                {selectedStatuses === 'all' || selectedStatuses.size === 0
                  ? messages.selectStatus
                  : `${selectedStatuses.size} ${messages.selected}`}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="Status filter"
              selectionMode="multiple"
              selectedKeys={selectedStatuses}
              onSelectionChange={handleStatusSelectionChange}
            >
              {testRunCaseStatus.map((status) => (
                <DropdownItem
                  key={status.uid}
                  textValue={testRunCaseStatusMessages[status.uid]}
                  startContent={<RunCaseStatus uid={status.uid} />}
                  className="flex items-center"
                >
                  {testRunCaseStatusMessages[status.uid]}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>

        <div className="flex-col space-y-1">
          <h3 className="text-default-500 text-small">{messages.tags}</h3>
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-32" endContent={<ChevronDown size={16} />}>
                {selectedTags === 'all' || selectedTags.size === 0
                  ? messages.selectTags
                  : `${selectedTags.size} ${messages.selected}`}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              className="max-h-[50vh] overflow-y-auto"
              aria-label="Tag filter"
              selectionMode="multiple"
              selectedKeys={selectedTags}
              onSelectionChange={setSelectedTags}
            >
              {tags.map((tag) => (
                <DropdownItem key={tag.id.toString()} textValue={tag.name}>
                  <span className="text-sm">{tag.name}</span>
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>

        <div className="flex-col space-y-1">
          <h3 className="text-default-500 text-small">{messages.filterByAssignee}</h3>
          <Dropdown>
            <DropdownTrigger>
              <Button size="sm" variant="bordered" className="w-36" endContent={<ChevronDown size={16} />}>
                <span className="truncate max-w-24">{assigneeLabel()}</span>
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="Assignee filter"
              selectionMode="single"
              selectedKeys={selectedAssignee ? new Set([selectedAssignee]) : new Set([])}
              onSelectionChange={(keys) => {
                if (keys === 'all') return;
                const val = Array.from(keys)[0] as string | undefined;
                setSelectedAssignee(val ?? '');
              }}
            >
              <>
                <DropdownItem key={ASSIGNEE_ME} textValue={messages.assignedToMe}>
                  {messages.assignedToMe}
                </DropdownItem>
                <DropdownItem key={ASSIGNEE_UNASSIGNED} textValue={messages.unassigned}>
                  {messages.unassigned}
                </DropdownItem>
                {members.map((m) => (
                  <DropdownItem key={String(m.user?.id)} textValue={m.user?.name}>
                    {m.user?.name}
                  </DropdownItem>
                ))}
              </>
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      <div className="flex justify-end">
        <AsyncButton className="me-2" size="sm" variant="light" onPress={handleClearFilter}>
          {messages.clearAll}
        </AsyncButton>
        <AsyncButton size="sm" variant="solid" color="primary" onPress={handleApplyFilter}>
          {messages.apply}
        </AsyncButton>
      </div>
    </div>
  );
}
