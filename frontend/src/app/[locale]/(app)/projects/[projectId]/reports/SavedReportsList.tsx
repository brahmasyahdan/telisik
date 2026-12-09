'use client';
import { Button, Card, CardBody, Chip, Skeleton } from '@heroui/react';
import { Pencil, Trash, Users, Lock } from 'lucide-react';
import { Link } from '@/src/i18n/routing';
import type { ApiSavedReport, ReportMetricUid, ReportPeriodUid } from '@/types/api';
import type { ReportsMessages } from '@/types/report';

type Props = {
  reports: ApiSavedReport[];
  isLoading: boolean;
  projectId: string;
  locale: string;
  messages: ReportsMessages;
  metricMessages: Record<ReportMetricUid, string>;
  periodMessages: Record<ReportPeriodUid, string>;
  onEdit: (report: ApiSavedReport) => void;
  onDelete: (report: ApiSavedReport) => void;
};

/** Report tersimpan milik saya dan yang dibagikan, sebagai kartu. */
export default function SavedReportsList({
  reports,
  isLoading,
  projectId,
  locale,
  messages,
  metricMessages,
  periodMessages,
  onEdit,
  onDelete,
}: Props) {
  if (isLoading && reports.length === 0) {
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-medium" />
        ))}
      </div>
    );
  }
  if (reports.length === 0) {
    return <p className="py-10 text-center text-sm text-default-500">{messages.noSavedReports}</p>;
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-label={messages.savedReports}>
      {reports.map((report) => (
        <li key={report.id}>
          <Card shadow="none" className="h-full border-1 border-divider">
            <CardBody className="gap-2">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/projects/${projectId}/reports/saved/${report.id}`}
                  locale={locale}
                  className="min-w-0 font-semibold hover:underline"
                >
                  {report.name}
                </Link>
                <Chip
                  size="sm"
                  variant="flat"
                  startContent={report.is_shared ? <Users size={12} /> : <Lock size={12} />}
                  className="shrink-0"
                >
                  {report.is_shared ? messages.shared : messages.private}
                </Chip>
              </div>
              <p className="text-sm text-default-600">
                {metricMessages[report.metric]} · {periodMessages[report.filters.period]}
              </p>
              {report.description && <p className="line-clamp-2 text-xs text-default-500">{report.description}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                <span className="truncate text-xs text-default-500">
                  {messages.owner}: {report.owner?.name ?? '–'}
                </span>
                {report.can_edit && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="light"
                      isIconOnly
                      aria-label={`${messages.edit} ${report.name}`}
                      onPress={() => onEdit(report)}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      size="sm"
                      variant="light"
                      color="danger"
                      isIconOnly
                      aria-label={`${messages.delete} ${report.name}`}
                      onPress={() => onDelete(report)}
                    >
                      <Trash size={14} />
                    </Button>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>
        </li>
      ))}
    </ul>
  );
}
