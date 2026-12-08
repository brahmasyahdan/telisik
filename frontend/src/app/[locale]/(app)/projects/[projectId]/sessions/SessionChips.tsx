'use client';
import { Chip } from '@heroui/react';
import { Bug, CircleHelp, Eye, StickyNote } from 'lucide-react';
import type { SessionEntryTypeUid, SessionStatusUid } from '@/types/api';
import type { SessionEntryTypeMessages, SessionStatusMessages } from '@/types/session';

type ChipColor = 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';

const STATUS_COLORS: Record<SessionStatusUid, ChipColor> = {
  planned: 'default',
  in_progress: 'primary',
  completed: 'success',
};

export const ENTRY_TYPE_STYLES: Record<SessionEntryTypeUid, { color: ChipColor; Icon: typeof Bug }> = {
  note: { color: 'default', Icon: StickyNote },
  observation: { color: 'secondary', Icon: Eye },
  question: { color: 'warning', Icon: CircleHelp },
  bug: { color: 'danger', Icon: Bug },
};

export function SessionStatusChip({ status, messages }: { status: SessionStatusUid; messages: SessionStatusMessages }) {
  return (
    <Chip size="sm" variant="flat" color={STATUS_COLORS[status]}>
      {messages[status]}
    </Chip>
  );
}

export function EntryTypeChip({ type, messages }: { type: SessionEntryTypeUid; messages: SessionEntryTypeMessages }) {
  const { color, Icon } = ENTRY_TYPE_STYLES[type];
  return (
    <Chip size="sm" variant="flat" color={color} startContent={<Icon size={12} className="ms-1" />}>
      {messages[type]}
    </Chip>
  );
}
