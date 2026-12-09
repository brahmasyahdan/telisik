'use client';
import { useEffect, useState } from 'react';
import { Chip, Tooltip } from '@heroui/react';
import { CalendarClock } from 'lucide-react';
import { formatDate, formatNumber } from '../../reports/reportFormat';
import { fetchRunForecast } from '@/lib/api/reports';
import { logError } from '@/utils/errorHandler';
import type { ApiRunForecast, ForecastStateUid } from '@/types/api';

export type RunForecastMessages = {
  forecast: string;
  forecastHint: string;
  velocity: string;
  casesPerDay: string;
  remaining: string;
  estimatedCompletion: string;
  dueDate: string;
  states: Record<ForecastStateUid, string>;
};

const STATE_COLOR: Record<ForecastStateUid, 'success' | 'warning' | 'danger' | 'default'> = {
  completed: 'success',
  on_track: 'success',
  at_risk: 'warning',
  overdue: 'danger',
  no_due_date: 'default',
  not_started: 'default',
  empty: 'default',
};

type Props = {
  runId: number;
  /** Berubah setiap ada hasil baru → prakiraan dimuat ulang. */
  refreshKey: string;
  locale: string;
  messages: RunForecastMessages;
};

/** Perkiraan tanggal selesai run dari laju eksekusi. */
export default function RunForecast({ runId, refreshKey, locale, messages }: Props) {
  const [forecast, setForecast] = useState<ApiRunForecast | null>(null);

  useEffect(() => {
    let active = true;
    fetchRunForecast(runId)
      .then((data) => active && setForecast(data))
      .catch((error: unknown) => logError('Error fetching run forecast', error));
    return () => {
      active = false;
    };
  }, [runId, refreshKey]);

  if (!forecast) return null;

  return (
    <section aria-label={messages.forecast} className="space-y-1 rounded-medium border-1 border-divider p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tooltip content={messages.forecastHint}>
          <h5 className="flex items-center gap-1 font-semibold">
            <CalendarClock size={14} />
            {messages.forecast}
          </h5>
        </Tooltip>
        <Chip size="sm" variant="flat" color={STATE_COLOR[forecast.state]} data-testid="forecast-state">
          {messages.states[forecast.state]}
        </Chip>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-default-600">
        <dt className="text-default-500">{messages.estimatedCompletion}</dt>
        <dd className="text-right">
          {forecast.estimated_completion_date ? formatDate(forecast.estimated_completion_date, locale) : '–'}
        </dd>
        <dt className="text-default-500">{messages.dueDate}</dt>
        <dd className="text-right">{forecast.due_date ? formatDate(forecast.due_date, locale) : '–'}</dd>
        <dt className="text-default-500">{messages.velocity}</dt>
        <dd className="text-right">
          {forecast.velocity_per_day !== null
            ? `${formatNumber(forecast.velocity_per_day, locale, 1)} ${messages.casesPerDay}`
            : '–'}
        </dd>
        <dt className="text-default-500">{messages.remaining}</dt>
        <dd className="text-right">{formatNumber(forecast.remaining, locale)}</dd>
      </dl>
    </section>
  );
}
