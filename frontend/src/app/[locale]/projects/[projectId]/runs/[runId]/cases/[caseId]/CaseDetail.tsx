'use client';

import { Alert, Chip } from '@heroui/react';
import { testTypes, findByUid } from '@/config/selection';
import type { ApiTestCase, ApiTestRunCase } from '@/types/api';
import type { RunDetailMessages } from '@/types/run';
import type { PriorityMessages } from '@/types/priority';
import type { TestTypeMessages } from '@/types/testType';
import TestCasePriority from '@/components/TestCasePriority';
import RichTextView from '@/components/RichTextView';
import UserAvatar from '@/components/UserAvatar';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';

type Props = {
  projectId: string;
  runCase: ApiTestRunCase;
  testCase: ApiTestCase & { deleted_at?: string | null };
  locale: string;
  messages: RunDetailMessages;
  testTypeMessages: TestTypeMessages;
  priorityMessages: PriorityMessages;
};

export default function CaseDetail({
  projectId,
  runCase,
  testCase,
  locale,
  messages,
  testTypeMessages,
  priorityMessages,
}: Props) {
  const isDeleted = Boolean(testCase.deleted_at);
  const typeUid = findByUid(testTypes, testCase.type)?.uid ?? 'other';
  const parameters = Object.entries(runCase.parameters ?? {});

  return (
    <div className="text-default-600 space-y-4">
      {isDeleted ? (
        <Alert color="warning" title={messages.deletedCase} />
      ) : (
        <Link
          href={`/projects/${projectId}/folders/${testCase.folder_id}/cases/${testCase.id}`}
          locale={locale}
          className={`${NextUiLinkClasses} font-semibold`}
        >
          #{testCase.id} {testCase.title}
        </Link>
      )}
      {isDeleted && (
        <p className="font-semibold">
          #{testCase.id} {testCase.title}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <p className="font-bold text-sm">{messages.priority}</p>
          <TestCasePriority priorityValue={testCase.priority} priorityMessages={priorityMessages} />
        </div>
        <div>
          <p className="font-bold text-sm">{messages.type}</p>
          <p className="text-sm">{testTypeMessages[typeUid]}</p>
        </div>
        <div>
          <p className="font-bold text-sm">{messages.assignee}</p>
          {runCase.assignee ? (
            <span className="flex items-center gap-1 text-sm">
              <UserAvatar size={20} username={runCase.assignee.name} avatarUrl={runCase.assignee.avatar_url} />
              {runCase.assignee.name}
            </span>
          ) : (
            <p className="text-sm">{messages.unassigned}</p>
          )}
        </div>
        <div>
          <p className="font-bold text-sm">{messages.tags}</p>
          <div className="flex gap-1 flex-wrap">
            {(testCase.tags ?? []).map((tag) => (
              <Chip key={tag.id} size="sm" variant="flat">
                {tag.name}
              </Chip>
            ))}
            {(testCase.tags ?? []).length === 0 && <span className="text-sm">-</span>}
          </div>
        </div>
      </div>

      {parameters.length > 0 && (
        <div>
          <p className="font-bold">{messages.parameters}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm">
            {parameters.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="font-mono">{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {testCase.description && (
        <div>
          <p className="font-bold">{messages.description}</p>
          <RichTextView html={testCase.description} />
        </div>
      )}

      {testCase.preconditions && (
        <div>
          <p className="font-bold">{messages.preconditions}</p>
          <RichTextView html={testCase.preconditions} />
        </div>
      )}

      {testCase.content_mode === 'steps' ? (
        <div>
          <p className="font-bold">{messages.steps}</p>
          <ol className="mt-2 space-y-2">
            {(testCase.steps ?? []).map((step, index) => (
              <li
                key={step.id}
                className="grid grid-cols-1 sm:grid-cols-[2rem_1fr_1fr] gap-2 rounded-small bg-default-50 p-2"
              >
                <span className="font-semibold text-default-500">{index + 1}.</span>
                <div>
                  <p className="text-xs text-default-500">{messages.detailsOfTheStep}</p>
                  <RichTextView html={step.action} />
                </div>
                <div>
                  <p className="text-xs text-default-500">{messages.expectedResult}</p>
                  <RichTextView html={step.expected} emptyText="-" />
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div>
          <p className="font-bold">{messages.expectedResult}</p>
          <RichTextView html={testCase.expected_result} emptyText="-" />
        </div>
      )}
    </div>
  );
}
