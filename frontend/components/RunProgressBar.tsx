import { Tooltip } from '@heroui/react';
import { testRunCaseStatus } from '@/config/selection';
import type { ApiRunProgress } from '@/types/api';
import type { TestRunCaseStatusMessages } from '@/types/status';

type Props = {
  progress: ApiRunProgress;
  statusMessages: TestRunCaseStatusMessages;
  className?: string;
};

/** Bar progres bertumpuk per status run case. */
export default function RunProgressBar({ progress, statusMessages, className }: Props) {
  const total = progress.total;
  const summary = testRunCaseStatus.map((s) => `${statusMessages[s.uid]}: ${progress.counts[s.uid] ?? 0}`).join(' · ');

  return (
    <Tooltip content={summary}>
      <div
        className={`flex h-2 w-full overflow-hidden rounded-full bg-default-200 ${className ?? ''}`}
        role="img"
        aria-label={summary}
      >
        {total > 0 &&
          testRunCaseStatus
            .filter((s) => s.uid !== 'untested')
            .map((s) => {
              const count = progress.counts[s.uid] ?? 0;
              if (count === 0) return null;
              return <div key={s.uid} style={{ width: `${(count / total) * 100}%`, backgroundColor: s.chartColor }} />;
            })}
      </div>
    </Tooltip>
  );
}
