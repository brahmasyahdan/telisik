'use client';
import { Button, Input, Select, SelectItem } from '@heroui/react';
import { RotateCcw } from 'lucide-react';
import { DEFAULT_FILTERS } from './reportFormat';
import { REPORT_PERIODS, type ApiReportFilters, type ReportInterval, type ReportPeriodUid } from '@/types/api';
import type { ReportsMessages } from '@/types/report';

export type FilterOption = { id: number; name: string };

type Props = {
  filters: ApiReportFilters;
  onChange: (filters: ApiReportFilters) => void;
  runs: FilterOption[];
  tags: FilterOption[];
  messages: ReportsMessages;
  periodMessages: Record<ReportPeriodUid, string>;
  /** Interval hanya relevan untuk metrik deret waktu. */
  showInterval?: boolean;
  showReset?: boolean;
};

const ids = (keys: unknown) => Array.from(keys as Set<string>).map(Number);

/** Filter laporan dalam satu baris: periode, rentang tanggal, interval, run, tag. */
export default function ReportFiltersBar({
  filters,
  onChange,
  runs,
  tags,
  messages,
  periodMessages,
  showInterval = true,
  showReset = true,
}: Props) {
  const update = (patch: Partial<ApiReportFilters>) => onChange({ ...filters, ...patch });
  const isDefault = JSON.stringify(filters) === JSON.stringify(DEFAULT_FILTERS);
  const knownRunIds = filters.run_ids.filter((id) => runs.some((run) => run.id === id)).map(String);
  const knownTagIds = filters.tag_ids.filter((id) => tags.some((tag) => tag.id === id)).map(String);

  return (
    <div className="flex flex-wrap items-end gap-2" role="group" aria-label={messages.filters}>
      <Select
        size="sm"
        variant="bordered"
        className="w-full sm:w-44"
        label={messages.period}
        selectedKeys={[filters.period]}
        disallowEmptySelection
        onSelectionChange={(keys) => {
          const period = Array.from(keys as Set<string>)[0] as ReportPeriodUid | undefined;
          if (period) update({ period });
        }}
      >
        {REPORT_PERIODS.map((period) => (
          <SelectItem key={period}>{periodMessages[period]}</SelectItem>
        ))}
      </Select>
      {filters.period === 'custom' && (
        <>
          <Input
            size="sm"
            variant="bordered"
            type="date"
            className="w-[calc(50%-0.25rem)] sm:w-40"
            label={messages.from}
            value={filters.from ?? ''}
            max={filters.to ?? undefined}
            onValueChange={(value) => update({ from: value || null })}
          />
          <Input
            size="sm"
            variant="bordered"
            type="date"
            className="w-[calc(50%-0.25rem)] sm:w-40"
            label={messages.to}
            value={filters.to ?? ''}
            min={filters.from ?? undefined}
            onValueChange={(value) => update({ to: value || null })}
          />
        </>
      )}
      {showInterval && (
        <Select
          size="sm"
          variant="bordered"
          className="w-full sm:w-36"
          label={messages.interval}
          selectedKeys={[filters.interval ?? 'auto']}
          disallowEmptySelection
          onSelectionChange={(keys) => {
            const key = Array.from(keys as Set<string>)[0];
            update({ interval: key === 'auto' || !key ? null : (key as ReportInterval) });
          }}
        >
          <SelectItem key="auto">{messages.intervalAuto}</SelectItem>
          <SelectItem key="day">{messages.intervalDay}</SelectItem>
          <SelectItem key="week">{messages.intervalWeek}</SelectItem>
        </Select>
      )}
      <Select
        size="sm"
        variant="bordered"
        className="w-full sm:w-56"
        label={messages.runs}
        placeholder={messages.allRuns}
        selectionMode="multiple"
        selectedKeys={new Set(knownRunIds)}
        onSelectionChange={(keys) => update({ run_ids: ids(keys) })}
      >
        {runs.map((run) => (
          <SelectItem key={String(run.id)}>{run.name}</SelectItem>
        ))}
      </Select>
      {tags.length > 0 && (
        <Select
          size="sm"
          variant="bordered"
          className="w-full sm:w-44"
          label={messages.tags}
          placeholder={messages.allTags}
          description={filters.tag_ids.length > 0 ? messages.tagFilterHint : undefined}
          selectionMode="multiple"
          selectedKeys={new Set(knownTagIds)}
          onSelectionChange={(keys) => update({ tag_ids: ids(keys) })}
        >
          {tags.map((tag) => (
            <SelectItem key={String(tag.id)}>{tag.name}</SelectItem>
          ))}
        </Select>
      )}
      {showReset && !isDefault && (
        <Button
          size="sm"
          variant="light"
          startContent={<RotateCcw size={14} />}
          onPress={() => onChange(DEFAULT_FILTERS)}
        >
          {messages.resetFilters}
        </Button>
      )}
    </div>
  );
}
