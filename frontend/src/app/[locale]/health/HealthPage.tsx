'use client';
import { useState, useEffect } from 'react';
import { Table, TableBody, TableRow, TableHeader, TableCell, Chip, TableColumn } from '@heroui/react';
import { LocaleCodeType } from '@/types/locale';
import { HealthMessages } from '@/types/health';
import { apiBaseUrl, isApiError } from '@/lib/api/client';
import { fetchHealth, HealthStatus } from '@/lib/api/health';
import { logError } from '@/utils/errorHandler';

type Props = {
  messages: HealthMessages;
  locale: LocaleCodeType;
};

export default function HealthPage({ messages, locale }: Props) {
  const [isFetching, setIsFetching] = useState<boolean>(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    async function load() {
      setIsFetching(true);
      try {
        setHealth(await fetchHealth());
      } catch (error: unknown) {
        // 503 tetap membawa body status "degraded"
        const body = isApiError(error) ? (error.body as unknown as { data?: HealthStatus } | null) : null;
        setHealth(body?.data ?? null);
        logError('Error fetching health data', error);
      } finally {
        setIsFetching(false);
      }
    }

    load();
  }, [locale]);

  const status = health?.status ?? 'error';

  return (
    <div className="container mx-auto max-w-3xl pt-16 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex items-center justify-between">
        <h3 className="font-bold">{messages.health_check}</h3>
      </div>

      <Table hideHeader aria-label="API server status">
        <TableHeader>
          <TableColumn>key</TableColumn>
          <TableColumn>value</TableColumn>
        </TableHeader>
        <TableBody>
          {[
            <TableRow key="version">
              <TableCell>{messages.app_version}</TableCell>
              <TableCell>{process.env.NEXT_PUBLIC_APP_VERSION ?? '-'}</TableCell>
            </TableRow>,
            <TableRow key="api">
              <TableCell>{messages.api_server}</TableCell>
              <TableCell className="break-all">{apiBaseUrl()}</TableCell>
            </TableRow>,
            <TableRow key="status">
              <TableCell>{messages.status}</TableCell>
              <TableCell>
                {isFetching ? (
                  <Chip>Loading...</Chip>
                ) : (
                  <Chip color={status === 'ok' ? 'success' : 'danger'}>{status}</Chip>
                )}
              </TableCell>
            </TableRow>,
            ...Object.entries(health?.checks ?? {}).map(([name, check]) => (
              <TableRow key={`check-${name}`}>
                <TableCell className="capitalize">{name}</TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={check.ok ? 'success' : 'danger'}>
                    {check.ok ? messages.ok : messages.error}
                  </Chip>
                </TableCell>
              </TableRow>
            )),
          ]}
        </TableBody>
      </Table>
    </div>
  );
}
