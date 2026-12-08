'use client';
import { useEffect, useState } from 'react';
import { Card, CardBody, Progress } from '@heroui/react';
import { CheckCheck, Pause, Play, RotateCcw } from 'lucide-react';
import { formatDuration, liveElapsed, timeboxUsage, timerActions, type TimerAction } from '../sessionState';
import AsyncButton from '@/components/AsyncButton';
import type { ApiSession } from '@/types/api';
import type { SessionsMessages } from '@/types/session';

type Props = {
  session: ApiSession;
  /** Waktu (ms, jam lokal) respons sesi diterima; dasar penghitungan timer berjalan. */
  receivedAt: number;
  canControl: boolean;
  onAction: (action: TimerAction) => Promise<void>;
  messages: SessionsMessages;
};

const ACTION_ICONS: Record<TimerAction, typeof Play> = {
  start: Play,
  resume: Play,
  pause: Pause,
  complete: CheckCheck,
  reopen: RotateCcw,
};

/** Timer sesi (berjalan di klien setiap detik) beserta tombol mulai/jeda/selesai. */
export default function SessionTimerCard({ session, receivedAt, canControl, onAction, messages }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!session.is_running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [session.is_running, receivedAt]);

  const elapsed = liveElapsed(session, receivedAt, Math.max(now, receivedAt));
  const usage = timeboxUsage(elapsed, session.timebox_minutes);
  const stateLabel =
    session.status === 'in_progress' ? (session.is_running ? messages.running : messages.paused) : null;

  return (
    <Card shadow="sm" radius="sm">
      <CardBody className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div
              className={`font-mono text-4xl font-semibold tabular-nums ${usage.isOver ? 'text-danger' : ''}`}
              role="timer"
              aria-label={messages.duration}
            >
              {formatDuration(elapsed)}
            </div>
            <p className="text-xs text-default-500">
              {messages.timebox}: {formatDuration(session.timebox_minutes * 60)}
              {stateLabel && <> · {stateLabel}</>}
              {usage.isOver && <span className="text-danger"> · {messages.overTimebox}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {timerActions(session).map((action) => {
              const Icon = ACTION_ICONS[action];
              const isPrimary = action === 'start' || action === 'resume' || action === 'reopen';
              return (
                <AsyncButton
                  key={action}
                  size="sm"
                  color={action === 'complete' ? 'success' : isPrimary ? 'primary' : 'default'}
                  variant={isPrimary ? 'solid' : 'flat'}
                  startContent={<Icon size={16} />}
                  isDisabled={!canControl}
                  onPress={() => onAction(action)}
                >
                  {messages[action]}
                </AsyncButton>
              );
            })}
          </div>
        </div>
        <Progress
          size="sm"
          aria-label={messages.timebox}
          value={usage.percent}
          color={usage.isOver ? 'danger' : usage.percent >= 80 ? 'warning' : 'primary'}
        />
      </CardBody>
    </Card>
  );
}
