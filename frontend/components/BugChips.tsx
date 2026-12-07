'use client';

import { Chip } from '@heroui/react';
import { bugSeverities, bugStatuses, findByUid } from '@/config/selection';
import type { BugSeverityUid, BugStatusUid } from '@/types/api';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';

export function BugSeverityChip({ severity, messages }: { severity: BugSeverityUid; messages: BugSeverityMessages }) {
  const entry = findByUid(bugSeverities, severity) ?? bugSeverities[1];
  return (
    <Chip size="sm" variant="flat" color={entry.color}>
      {messages[entry.uid]}
    </Chip>
  );
}

export function BugStatusChip({ status, messages }: { status: BugStatusUid; messages: BugStatusMessages }) {
  const entry = findByUid(bugStatuses, status) ?? bugStatuses[0];
  return (
    <Chip size="sm" variant="dot" color={entry.color}>
      {messages[entry.uid]}
    </Chip>
  );
}
