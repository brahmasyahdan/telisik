'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Autocomplete,
  AutocompleteItem,
  Card,
  CardBody,
  Checkbox,
  Chip,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Radio,
  RadioGroup,
  Spinner,
  Tooltip,
  addToast,
} from '@heroui/react';
import { ExternalLink, RotateCw, Send, Unlink } from 'lucide-react';
import dayjs from 'dayjs';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import {
  deleteExternalLink,
  fetchBugExternalLinks,
  pushBugToJira,
  retryExternalLink,
  searchJiraIssues,
} from '@/lib/api/integrations';
import { isApiError } from '@/lib/api/client';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { logError } from '@/utils/errorHandler';
import type { ApiExternalIssue, ApiExternalLink, ApiTrackerInfo, ExternalLinkMode } from '@/types/api';
import type { JiraMessages } from '@/types/integration';

const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]*-\d+$/;
const POLL_INTERVAL_MS = 3000;

type Props = {
  projectId: string;
  bugId: number;
  attachmentsCount: number;
  canReport: boolean;
  canManage: boolean;
  messages: JiraMessages;
};

function SyncStateChip({ link, messages }: { link: ApiExternalLink; messages: JiraMessages }) {
  if (link.sync_state === 'pending') {
    return (
      <Chip size="sm" variant="flat" color="primary" startContent={<Spinner size="sm" color="current" />}>
        {messages.statePending}
      </Chip>
    );
  }
  return (
    <Chip size="sm" variant="flat" color={link.sync_state === 'synced' ? 'success' : 'danger'}>
      {link.sync_state === 'synced' ? messages.stateSynced : messages.stateFailed}
    </Chip>
  );
}

export default function BugJiraPanel({ projectId, bugId, attachmentsCount, canReport, canManage, messages }: Props) {
  const [links, setLinks] = useState<ApiExternalLink[]>([]);
  const [tracker, setTracker] = useState<ApiTrackerInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<ApiExternalLink | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetchBugExternalLinks(bugId);
      setLinks(res.data);
      setTracker(res.meta.tracker);
    } catch (error: unknown) {
      logError('Error fetching Jira links', error);
    } finally {
      setIsLoading(false);
    }
  }, [bugId]);

  useEffect(() => {
    load();
  }, [load]);

  // Pengiriman diproses di antrean: muat ulang berkala selama masih ada yang pending.
  const hasPending = links.some((link) => link.sync_state === 'pending');
  useEffect(() => {
    if (!hasPending) return;
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [hasPending, load]);

  const onRetry = async (link: ApiExternalLink) => {
    try {
      await retryExternalLink(link.id);
      await load();
    } catch (error: unknown) {
      addToast({ title: messages.failedToSend, color: 'danger', description: isApiError(error) ? error.message : '' });
    }
  };

  const onUnlink = async () => {
    if (!unlinkTarget) return;
    try {
      await deleteExternalLink(unlinkTarget.id);
      setUnlinkTarget(null);
      await load();
    } catch (error: unknown) {
      logError('Error unlinking Jira issue', error);
    }
  };

  const hasCreatedIssue = links.some(
    (link) => link.mode === 'create' && (link.external_key || link.sync_state === 'pending')
  );

  return (
    <Card shadow="none" className="border-1 border-divider h-fit">
      <CardBody className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">{messages.jira}</h4>
          {tracker?.enabled && canReport && (
            <AsyncButton
              size="sm"
              color="primary"
              variant="flat"
              startContent={<Send size={14} />}
              onPress={() => setIsDialogOpen(true)}
            >
              {messages.sendToJira}
            </AsyncButton>
          )}
        </div>

        {isLoading && <Spinner size="sm" />}

        {!isLoading && !tracker?.enabled && (
          <p className="text-xs text-default-500">
            {messages.notEnabled}{' '}
            {canManage && (
              <Link href={`/projects/${projectId}/settings#jira`} className={`${NextUiLinkClasses} text-xs`}>
                {messages.openSettings}
              </Link>
            )}
          </p>
        )}

        {!isLoading && tracker?.enabled && links.length === 0 && (
          <p className="text-xs text-default-500">{messages.noLinks}</p>
        )}

        {links.map((link) => (
          <div key={link.id} className="rounded-medium border-1 border-divider p-2 space-y-1 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {link.external_key && link.external_url ? (
                <a
                  href={link.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                  {link.external_key}
                  <ExternalLink size={12} />
                </a>
              ) : (
                <span className="text-default-500">—</span>
              )}
              <Chip size="sm" variant="bordered">
                {link.mode === 'create' ? messages.newIssue : messages.comment}
              </Chip>
              {link.external_status && (
                <Tooltip content={messages.jiraStatus}>
                  <Chip size="sm" variant="flat">
                    {link.external_status}
                  </Chip>
                </Tooltip>
              )}
              <SyncStateChip link={link} messages={messages} />
            </div>
            {link.last_error && <p className="text-xs text-danger break-words">{link.last_error}</p>}
            <div className="flex items-center justify-between gap-2 text-xs text-default-500">
              <span>
                {messages.lastSynced}:{' '}
                {link.last_synced_at ? dayjs(link.last_synced_at).format('YYYY/MM/DD HH:mm') : '-'}
              </span>
              <div className="flex gap-1">
                {link.sync_state === 'failed' && canReport && (
                  <AsyncButton
                    size="sm"
                    variant="light"
                    startContent={<RotateCw size={12} />}
                    onPress={() => onRetry(link)}
                  >
                    {messages.retry}
                  </AsyncButton>
                )}
                {canManage && link.sync_state !== 'pending' && (
                  <Tooltip content={messages.unlink}>
                    <AsyncButton
                      isIconOnly
                      size="sm"
                      variant="light"
                      aria-label={messages.unlink}
                      onPress={() => setUnlinkTarget(link)}
                    >
                      <Unlink size={12} />
                    </AsyncButton>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        ))}
      </CardBody>

      {isDialogOpen && (
        <SendToJiraDialog
          projectId={Number(projectId)}
          bugId={bugId}
          attachmentsCount={attachmentsCount}
          projectKey={tracker?.project_key ?? null}
          canCreate={!hasCreatedIssue}
          messages={messages}
          onClose={() => setIsDialogOpen(false)}
          onSent={async () => {
            setIsDialogOpen(false);
            await load();
          }}
        />
      )}

      <DeleteConfirmDialog
        isOpen={unlinkTarget !== null}
        onCancel={() => setUnlinkTarget(null)}
        onConfirm={onUnlink}
        closeText={messages.cancel}
        confirmText={messages.unlinkConfirm}
        deleteText={messages.unlink}
      />
    </Card>
  );
}

type DialogProps = {
  projectId: number;
  bugId: number;
  attachmentsCount: number;
  projectKey: string | null;
  canCreate: boolean;
  messages: JiraMessages;
  onClose: () => void;
  onSent: () => void;
};

function SendToJiraDialog({
  projectId,
  bugId,
  attachmentsCount,
  projectKey,
  canCreate,
  messages,
  onClose,
  onSent,
}: DialogProps) {
  const [mode, setMode] = useState<ExternalLinkMode>(canCreate ? 'create' : 'comment');
  const [query, setQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiExternalIssue[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [includeAttachments, setIncludeAttachments] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  // Autocomplete issue (debounce 300 ms, request lama dibatalkan)
  useEffect(() => {
    if (mode !== 'comment' || query.trim() === '') {
      setIssues([]);
      return;
    }
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsSearching(true);
      try {
        setIssues(await searchJiraIssues(projectId, query.trim(), controller.signal));
        setError('');
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(isApiError(err) ? err.message : String(err));
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [mode, query, projectId]);

  const typedKey = query.trim().toUpperCase();
  const issueKey = selectedKey ?? (ISSUE_KEY_PATTERN.test(typedKey) ? typedKey : null);
  const canSubmit = mode === 'create' ? canCreate : issueKey !== null;

  const onSubmit = async () => {
    setIsSending(true);
    setError('');
    try {
      await pushBugToJira(bugId, {
        mode,
        issue_key: mode === 'comment' ? (issueKey ?? undefined) : undefined,
        include_attachments: includeAttachments,
      });
      addToast({ title: messages.queued, color: 'success' });
      onSent();
    } catch (err: unknown) {
      setError(isApiError(err) ? (Object.values(err.errors)[0]?.[0] ?? err.message) : String(err));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal isOpen onOpenChange={(open) => !open && onClose()} size="lg">
      <ModalContent>
        <ModalHeader>{messages.sendToJira}</ModalHeader>
        <ModalBody className="space-y-2">
          <RadioGroup size="sm" value={mode} onValueChange={(value) => setMode(value as ExternalLinkMode)}>
            <Radio
              value="create"
              isDisabled={!canCreate}
              description={canCreate ? messages.modeCreateHint : messages.alreadyCreated}
            >
              {messages.modeCreate}
              {projectKey ? ` (${projectKey})` : ''}
            </Radio>
            <Radio value="comment" description={messages.modeCommentHint}>
              {messages.modeComment}
            </Radio>
          </RadioGroup>

          {mode === 'comment' && (
            <Autocomplete
              size="sm"
              label={messages.issueKey}
              placeholder={messages.searchIssue}
              allowsCustomValue
              inputValue={query}
              onInputChange={(value) => {
                setQuery(value);
                setSelectedKey(null);
              }}
              onSelectionChange={(key) => {
                if (key) {
                  const value = String(key);
                  setSelectedKey(value);
                  setQuery(value);
                }
              }}
              items={issues}
              isLoading={isSearching}
              listboxProps={{ emptyContent: messages.noIssuesFound }}
            >
              {(issue) => (
                <AutocompleteItem key={issue.key} textValue={issue.key}>
                  <div className="flex flex-col">
                    <span className="font-semibold">{issue.key}</span>
                    {issue.summary && <span className="text-xs text-default-500">{issue.summary}</span>}
                  </div>
                </AutocompleteItem>
              )}
            </Autocomplete>
          )}

          {attachmentsCount > 0 && (
            <Checkbox size="sm" isSelected={includeAttachments} onValueChange={setIncludeAttachments}>
              {messages.includeAttachments} ({attachmentsCount})
            </Checkbox>
          )}

          {error && <p className="text-sm text-danger">{error}</p>}
        </ModalBody>
        <ModalFooter>
          <AsyncButton variant="light" onPress={onClose}>
            {messages.cancel}
          </AsyncButton>
          <AsyncButton
            color="primary"
            startContent={<Send size={14} />}
            isLoading={isSending}
            isDisabled={!canSubmit}
            onPress={onSubmit}
          >
            {messages.send}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
