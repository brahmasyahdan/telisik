'use client';
import { Card, CardBody, CardHeader, Chip, Divider } from '@heroui/react';
import { Bug, ClipboardList } from 'lucide-react';
import dayjs from 'dayjs';
import { EntryTypeChip } from '../SessionChips';
import type { SessionDigest } from '../sessionState';
import { BugStatusChip } from '@/components/BugChips';
import UserAvatar from '@/components/UserAvatar';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { SESSION_ENTRY_TYPES, type ApiSession } from '@/types/api';
import type { BugStatusMessages } from '@/types/bug';
import type { SessionEntryTypeMessages, SessionsMessages } from '@/types/session';

function formatDate(value: string | null | undefined) {
  return value ? dayjs(value).format('YYYY/MM/DD HH:mm') : '-';
}

/** Charter, area, tester, tag, dan waktu sesi. */
export function SessionInfoCard({ session, messages }: { session: ApiSession; messages: SessionsMessages }) {
  return (
    <Card shadow="sm" radius="sm">
      <CardBody className="gap-3 text-sm">
        <section aria-label={messages.charter}>
          <h4 className="text-xs font-semibold uppercase text-default-500">{messages.charter}</h4>
          <p className="whitespace-pre-wrap break-words">{session.charter}</p>
        </section>
        {session.areas && (
          <section aria-label={messages.areas}>
            <h4 className="text-xs font-semibold uppercase text-default-500">{messages.areas}</h4>
            <p className="whitespace-pre-wrap break-words">{session.areas}</p>
          </section>
        )}
        <Divider />
        <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-2">
          <dt className="text-default-500">{messages.testers}</dt>
          <dd className="flex flex-wrap gap-2">
            {(session.testers ?? []).map((tester) => (
              <span key={tester.id} className="flex items-center gap-1">
                <UserAvatar size={20} username={tester.name} avatarUrl={tester.avatar_url} />
                {tester.name}
              </span>
            ))}
          </dd>
          {(session.tags?.length ?? 0) > 0 && (
            <>
              <dt className="text-default-500">{messages.tags}</dt>
              <dd className="flex flex-wrap gap-1">
                {session.tags?.map((tag) => (
                  <Chip key={tag.id} size="sm" variant="flat">
                    {tag.name}
                  </Chip>
                ))}
              </dd>
            </>
          )}
          <dt className="text-default-500">{messages.createdBy}</dt>
          <dd>{session.created_by?.name ?? '-'}</dd>
          <dt className="text-default-500">{messages.startedAt}</dt>
          <dd>{formatDate(session.started_at)}</dd>
          {session.completed_at && (
            <>
              <dt className="text-default-500">{messages.completedAt}</dt>
              <dd>{formatDate(session.completed_at)}</dd>
            </>
          )}
        </dl>
      </CardBody>
    </Card>
  );
}

type SummaryProps = {
  session: ApiSession;
  digest: SessionDigest;
  projectId: string;
  locale: string;
  messages: SessionsMessages;
  entryTypeMessages: SessionEntryTypeMessages;
  bugStatusMessages: BugStatusMessages;
};

/** Ringkasan sesi: jumlah catatan per jenis, bug & test case hasil konversi, catatan per tester. */
export function SessionSummaryCard({
  session,
  digest,
  projectId,
  locale,
  messages,
  entryTypeMessages,
  bugStatusMessages,
}: SummaryProps) {
  return (
    <Card shadow="sm" radius="sm" as="section" aria-label={messages.summary}>
      <CardHeader className="pb-0">
        <h4 className="font-semibold">{messages.summary}</h4>
      </CardHeader>
      <CardBody className="gap-3 text-sm">
        <ul className="grid grid-cols-2 gap-2">
          {SESSION_ENTRY_TYPES.map((type) => (
            <li key={type} className="flex items-center justify-between gap-2 rounded-small bg-default-100 px-2 py-1">
              <EntryTypeChip type={type} messages={entryTypeMessages} />
              <span className="font-semibold tabular-nums" data-testid={`count-${type}`}>
                {digest.counts[type]}
              </span>
            </li>
          ))}
        </ul>

        <div>
          <h5 className="mb-1 text-xs font-semibold uppercase text-default-500">
            {messages.bugsCreated} ({digest.bugs.length})
          </h5>
          {digest.bugs.length === 0 ? (
            <p className="text-default-400">{messages.noneYet}</p>
          ) : (
            <ul className="space-y-1">
              {digest.bugs.map((bug) => (
                <li key={bug.id} className="flex min-w-0 items-center gap-2">
                  <Bug size={14} className="shrink-0 text-danger" />
                  <Link
                    href={`/projects/${projectId}/bugs/${bug.id}`}
                    locale={locale}
                    className={`${NextUiLinkClasses} truncate`}
                  >
                    #{bug.number} {bug.title}
                  </Link>
                  <BugStatusChip status={bug.status} messages={bugStatusMessages} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h5 className="mb-1 text-xs font-semibold uppercase text-default-500">
            {messages.casesCreated} ({digest.testCases.length})
          </h5>
          {digest.testCases.length === 0 ? (
            <p className="text-default-400">{messages.noneYet}</p>
          ) : (
            <ul className="space-y-1">
              {digest.testCases.map((testCase) => (
                <li key={testCase.id} className="flex min-w-0 items-center gap-2">
                  <ClipboardList size={14} className="shrink-0 text-primary" />
                  {testCase.is_deleted ? (
                    <span className="truncate">
                      {testCase.title} {messages.deleted}
                    </span>
                  ) : (
                    <Link
                      href={`/projects/${projectId}/folders/${testCase.folder_id}/cases/${testCase.id}`}
                      locale={locale}
                      className={`${NextUiLinkClasses} truncate`}
                    >
                      {testCase.title}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {(session.testers?.length ?? 0) > 0 && (
          <div>
            <h5 className="mb-1 text-xs font-semibold uppercase text-default-500">{messages.notesByTester}</h5>
            <ul className="space-y-1">
              {session.testers?.map((tester) => (
                <li key={tester.id} className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1">
                    <UserAvatar size={18} username={tester.name} avatarUrl={tester.avatar_url} />
                    <span className="truncate">{tester.name}</span>
                  </span>
                  <span className="tabular-nums">{digest.byAuthor.get(tester.id) ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
