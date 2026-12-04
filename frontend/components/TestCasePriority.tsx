import { Circle } from 'lucide-react';
import { findByUid, priorities } from '@/config/selection';
import { PriorityMessages, PriorityUidType } from '@/types/priority';

type Props = {
  priorityValue: PriorityUidType;
  priorityMessages: PriorityMessages;
};

export default function TestCasePriority({ priorityValue, priorityMessages }: Props) {
  const priority = findByUid(priorities, priorityValue) ?? priorities[2];
  return (
    <div className="flex items-center">
      <Circle size={8} color={priority.color} fill={priority.color} />
      <div className="ms-3">{priorityMessages[priority.uid]}</div>
    </div>
  );
}
