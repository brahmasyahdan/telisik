'use client';
import { FormEvent, useEffect, useState } from 'react';
import { Input, Select, SelectItem } from '@heroui/react';
import { Search } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { usePathname, useRouter } from '@/src/i18n/routing';
import { bugSeverities, bugStatuses } from '@/config/selection';
import type { PublicBugQuery, PublicBugSort } from '@/types/api';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';

export type PublicFilterMessages = {
  search: string;
  status: string;
  severity: string;
  allStatuses: string;
  active: string;
  allSeverities: string;
  sort: string;
  sortNewest: string;
  sortUpdated: string;
  sortSeverity: string;
  sortNumber: string;
  reset: string;
};

type Props = {
  query: PublicBugQuery;
  messages: PublicFilterMessages;
  severityMessages: BugSeverityMessages;
  statusMessages: BugStatusMessages;
};

const ALL = 'all';

/** Filter halaman publik: mengubah query string, data dirender ulang di server. */
export default function PublicBugFilters({ query, messages, severityMessages, statusMessages }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(query.q ?? '');

  useEffect(() => setQ(query.q ?? ''), [query.q]);

  const navigate = (overrides: Partial<PublicBugQuery>) => {
    const merged = { ...query, ...overrides, page: undefined };
    const params = new URLSearchParams();
    (['q', 'status', 'severity', 'sort'] as const).forEach((key) => {
      const value = merged[key];
      if (value) params.set(key, String(value));
    });
    const text = params.toString();
    router.push(`${pathname}${text ? `?${text}` : ''}`, { scroll: false });
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    navigate({ q: q.trim() || undefined });
  };

  const sorts: { key: PublicBugSort; label: string }[] = [
    { key: '-created_at', label: messages.sortNewest },
    { key: '-updated_at', label: messages.sortUpdated },
    { key: 'severity', label: messages.sortSeverity },
    { key: '-number', label: messages.sortNumber },
  ];
  const hasFilter = !!(query.q || query.status || query.severity || query.sort);

  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-center">
      <form onSubmit={onSearch} className="md:flex-1">
        <Input
          size="sm"
          type="search"
          aria-label={messages.search}
          placeholder={messages.search}
          value={q}
          onValueChange={setQ}
          startContent={<Search size={16} className="text-default-400" />}
          maxLength={100}
        />
      </form>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex">
        <Select
          size="sm"
          aria-label={messages.status}
          className="md:w-48"
          selectedKeys={[query.status ?? ALL]}
          disallowEmptySelection
          onSelectionChange={(keys) => {
            const value = String(Array.from(keys)[0]);
            navigate({ status: value === ALL ? undefined : (value as PublicBugQuery['status']) });
          }}
        >
          {[
            <SelectItem key={ALL}>{messages.allStatuses}</SelectItem>,
            <SelectItem key="active">{messages.active}</SelectItem>,
            ...bugStatuses.map((status) => <SelectItem key={status.uid}>{statusMessages[status.uid]}</SelectItem>),
          ]}
        </Select>
        <Select
          size="sm"
          aria-label={messages.severity}
          className="md:w-40"
          selectedKeys={[query.severity ?? ALL]}
          disallowEmptySelection
          onSelectionChange={(keys) => {
            const value = String(Array.from(keys)[0]);
            navigate({ severity: value === ALL ? undefined : (value as PublicBugQuery['severity']) });
          }}
        >
          {[
            <SelectItem key={ALL}>{messages.allSeverities}</SelectItem>,
            ...bugSeverities.map((severity) => (
              <SelectItem key={severity.uid}>{severityMessages[severity.uid]}</SelectItem>
            )),
          ]}
        </Select>
        <Select
          size="sm"
          aria-label={messages.sort}
          className="md:w-44"
          selectedKeys={[query.sort ?? '-created_at']}
          disallowEmptySelection
          onSelectionChange={(keys) => {
            const value = String(Array.from(keys)[0]) as PublicBugSort;
            navigate({ sort: value === '-created_at' ? undefined : value });
          }}
        >
          {sorts.map((sort) => (
            <SelectItem key={sort.key}>{sort.label}</SelectItem>
          ))}
        </Select>
        {hasFilter && (
          <AsyncButton size="sm" variant="light" onPress={() => router.push(pathname, { scroll: false })}>
            {messages.reset}
          </AsyncButton>
        )}
      </div>
    </div>
  );
}
