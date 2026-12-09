'use client';
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from '@heroui/react';
import { cellText, isNumericColumn, type ReportLabels } from './reportFormat';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import type { ApiReportDataset } from '@/types/api';

type Props = {
  dataset: ApiReportDataset;
  labels: ReportLabels;
  locale: string;
  projectId: string;
  title: string;
  emptyText: string;
};

/** Tabel data laporan (juga tampilan aksesibel untuk setiap chart). */
export default function ReportTable({ dataset, labels, locale, projectId, title, emptyText }: Props) {
  const columns = dataset.columns.map((column, index) => ({ ...column, index }));

  return (
    <div className="w-full overflow-x-auto">
      <Table
        aria-label={title}
        removeWrapper
        isCompact
        isStriped
        classNames={{ th: 'whitespace-nowrap', td: 'whitespace-nowrap' }}
      >
        <TableHeader columns={columns}>
          {(column) => (
            <TableColumn key={column.key} className={isNumericColumn(column.type) ? 'text-right' : ''}>
              {labels.columns[column.key] ?? column.key}
            </TableColumn>
          )}
        </TableHeader>
        <TableBody emptyContent={emptyText}>
          {dataset.rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {columns.map((column) => {
                const text = cellText(column.type, row[column.key] ?? null, labels, locale);
                const numeric = isNumericColumn(column.type);
                return (
                  <TableCell key={column.key} className={numeric ? 'text-right tabular-nums' : ''}>
                    {column.key === 'run' && typeof row.run_id === 'number' ? (
                      <Link
                        href={`/projects/${projectId}/runs/${row.run_id}`}
                        locale={locale}
                        className={NextUiLinkClasses}
                      >
                        {text}
                      </Link>
                    ) : (
                      text
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
