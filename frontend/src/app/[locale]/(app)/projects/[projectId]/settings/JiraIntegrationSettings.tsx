'use client';
import { useEffect, useState } from 'react';
import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Divider,
  Input,
  Select,
  SelectItem,
  Spinner,
  Switch,
  addToast,
} from '@heroui/react';
import { Copy, Eye, EyeOff, Plug, Plus, RefreshCw, Save, Trash } from 'lucide-react';
import dayjs from 'dayjs';
import {
  JiraFormState,
  SEVERITY_KEYS,
  emptyJiraForm,
  formFromConnection,
  isJiraFormDirty,
  toJiraPayload,
} from './jiraForm';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { fetchJiraConnection, saveJiraConnection, testJiraConnection } from '@/lib/api/integrations';
import { isApiError } from '@/lib/api/client';
import { bugStatuses } from '@/config/selection';
import { logError } from '@/utils/errorHandler';
import type { ApiJiraConnection, ApiJiraTestResult, BugStatusUid } from '@/types/api';
import type { JiraMessages } from '@/types/integration';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';

type Props = {
  projectId: number;
  messages: JiraMessages;
  severityMessages: BugSeverityMessages;
  statusMessages: BugStatusMessages;
};

/** Nilai dari hasil Test Connection; bila `onPick` ada, klik untuk mengisi field. */
function Suggestions({ label, values, onPick }: { label: string; values: string[]; onPick?: (value: string) => void }) {
  if (values.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs text-default-500">
      <span>{label}</span>
      {values.map((value) => (
        <Chip
          key={value}
          size="sm"
          variant="flat"
          className={onPick ? 'cursor-pointer' : undefined}
          onClick={onPick ? () => onPick(value) : undefined}
        >
          {value}
        </Chip>
      ))}
    </div>
  );
}

export default function JiraIntegrationSettings({ projectId, messages, severityMessages, statusMessages }: Props) {
  const [connection, setConnection] = useState<ApiJiraConnection | null>(null);
  const [initial, setInitial] = useState<JiraFormState>(emptyJiraForm);
  const [form, setForm] = useState<JiraFormState>(emptyJiraForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ApiJiraTestResult | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [isRegenerateOpen, setIsRegenerateOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchJiraConnection(projectId)
      .then((data) => {
        if (!active) return;
        const state = formFromConnection(data);
        setConnection(data);
        setInitial(state);
        setForm(state);
      })
      .catch((error: unknown) => logError('Error fetching Jira settings', error))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [projectId]);

  const update = <K extends keyof JiraFormState>(key: K, value: JiraFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const applyErrors = (error: unknown) => {
    if (isApiError(error) && error.isValidation) {
      setErrors(Object.fromEntries(Object.entries(error.errors).map(([key, list]) => [key, list[0]])));
    }
  };

  const onSave = async (extra: { regenerate_webhook_secret?: boolean } = {}) => {
    setIsSaving(true);
    setErrors({});
    try {
      const saved = await saveJiraConnection(projectId, { ...toJiraPayload(form), ...extra });
      const state = formFromConnection(saved);
      setConnection(saved);
      setInitial(state);
      setForm(state);
      addToast({ title: messages.saved, color: 'success' });
    } catch (error: unknown) {
      applyErrors(error);
      addToast({
        title: messages.failedToSave,
        color: 'danger',
        description: isApiError(error) ? error.message : undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const onTest = async () => {
    setIsTesting(true);
    setErrors({});
    setTestResult(null);
    try {
      setTestResult(await testJiraConnection(projectId, toJiraPayload(form)));
    } catch (error: unknown) {
      applyErrors(error);
      setTestResult({ ok: false, message: isApiError(error) ? error.message : String(error) });
    } finally {
      setIsTesting(false);
    }
  };

  const copy = async (value: string | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      addToast({ title: messages.copied, color: 'success' });
    } catch (error: unknown) {
      logError('Clipboard error', error);
    }
  };

  const updateStatusRow = (index: number, patch: Partial<{ external: string; status: BugStatusUid }>) => {
    update(
      'status_map',
      form.status_map.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-6">
        <Spinner size="sm" />
      </div>
    );
  }

  const isDirty = isJiraFormDirty(initial, form);
  const okResult = testResult?.ok ? testResult : null;
  const statusChip = connection?.is_enabled
    ? { color: 'success' as const, label: messages.enabled }
    : connection?.id && !connection.is_configured
      ? { color: 'warning' as const, label: messages.incomplete }
      : { color: 'default' as const, label: messages.disabled };

  return (
    <Card shadow="none" className="border-1 border-divider">
      <CardHeader className="flex flex-col items-start gap-1">
        <div className="flex w-full items-center justify-between gap-2">
          <h3 className="font-bold flex items-center gap-2">
            <Plug size={18} />
            {messages.jiraIntegration}
          </h3>
          <Chip size="sm" variant="flat" color={statusChip.color}>
            {statusChip.label}
          </Chip>
        </div>
        <p className="text-sm text-default-500">{messages.jiraIntegrationHint}</p>
      </CardHeader>
      <Divider />
      <CardBody className="space-y-4">
        <Switch size="sm" isSelected={form.is_enabled} onValueChange={(value) => update('is_enabled', value)}>
          {messages.enableIntegration}
        </Switch>
        {errors.is_enabled && <p className="text-sm text-danger">{errors.is_enabled}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            size="sm"
            type="url"
            label={messages.baseUrl}
            placeholder={messages.baseUrlPlaceholder}
            value={form.base_url}
            onValueChange={(value) => update('base_url', value)}
            isInvalid={!!errors.base_url}
            errorMessage={errors.base_url}
            className="sm:col-span-2"
          />
          <Input
            size="sm"
            type="email"
            label={messages.email}
            value={form.email}
            onValueChange={(value) => update('email', value)}
            isInvalid={!!errors.email}
            errorMessage={errors.email}
            autoComplete="off"
          />
          <Input
            size="sm"
            type="password"
            label={messages.apiToken}
            value={form.api_token}
            onValueChange={(value) => update('api_token', value)}
            placeholder={connection?.has_api_token ? '••••••••' : undefined}
            description={connection?.has_api_token ? messages.apiTokenSaved : messages.apiTokenHint}
            isInvalid={!!errors.api_token}
            errorMessage={errors.api_token}
            autoComplete="new-password"
          />
          <Input
            size="sm"
            label={messages.projectKey}
            placeholder="TEL"
            value={form.project_key}
            onValueChange={(value) => update('project_key', value.toUpperCase())}
            isInvalid={!!errors.project_key}
            errorMessage={errors.project_key}
          />
          <div className="space-y-1">
            <Input
              size="sm"
              label={messages.issueType}
              placeholder="Bug"
              value={form.issue_type}
              onValueChange={(value) => update('issue_type', value)}
              isInvalid={!!errors.issue_type || okResult?.issue_type_valid === false}
              errorMessage={
                errors.issue_type || (okResult?.issue_type_valid === false ? messages.issueTypeNotFound : '')
              }
            />
            <Suggestions
              label={messages.suggestions}
              values={okResult?.issue_types ?? []}
              onPick={(value) => update('issue_type', value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AsyncButton
            size="sm"
            variant="bordered"
            startContent={<Plug size={16} />}
            isLoading={isTesting}
            onPress={onTest}
          >
            {messages.testConnection}
          </AsyncButton>
        </div>
        {testResult && (
          <Alert
            color={testResult.ok ? 'success' : 'danger'}
            title={testResult.ok ? messages.connectionOk : messages.connectionFailed}
            description={
              testResult.ok
                ? `${messages.account}: ${testResult.account} · ${messages.project}: ${testResult.project.name} (${testResult.project.key})`
                : testResult.message
            }
          />
        )}

        <Divider />
        <div className="space-y-2">
          <div>
            <h4 className="text-sm font-semibold">{messages.severityPriorityMap}</h4>
            <p className="text-xs text-default-500">{messages.severityPriorityHint}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SEVERITY_KEYS.map((severity) => (
              <Input
                key={severity}
                size="sm"
                label={severityMessages[severity]}
                value={form.severity_priority_map[severity]}
                onValueChange={(value) =>
                  update('severity_priority_map', { ...form.severity_priority_map, [severity]: value })
                }
              />
            ))}
          </div>
          <Suggestions label={messages.suggestions} values={okResult?.priorities ?? []} />
        </div>

        <Divider />
        <div className="space-y-2">
          <div>
            <h4 className="text-sm font-semibold">{messages.statusMap}</h4>
            <p className="text-xs text-default-500">{messages.statusMapHint}</p>
          </div>
          {form.status_map.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                size="sm"
                aria-label={messages.jiraStatus}
                placeholder={messages.jiraStatus}
                value={row.external}
                onValueChange={(value) => updateStatusRow(index, { external: value })}
                isInvalid={!!errors[`status_map.${index}.external`]}
                errorMessage={errors[`status_map.${index}.external`]}
              />
              <span className="text-default-400">→</span>
              <Select
                size="sm"
                aria-label={messages.bugStatus}
                selectedKeys={[row.status]}
                onSelectionChange={(keys) => {
                  const value = Array.from(keys)[0] as BugStatusUid | undefined;
                  if (value) updateStatusRow(index, { status: value });
                }}
                className="max-w-[12rem]"
              >
                {bugStatuses.map((status) => (
                  <SelectItem key={status.uid}>{statusMessages[status.uid]}</SelectItem>
                ))}
              </Select>
              <AsyncButton
                isIconOnly
                size="sm"
                variant="light"
                aria-label={messages.remove}
                onPress={() =>
                  update(
                    'status_map',
                    form.status_map.filter((_, i) => i !== index)
                  )
                }
              >
                <Trash size={16} />
              </AsyncButton>
            </div>
          ))}
          <Suggestions
            label={messages.suggestions}
            values={(okResult?.statuses ?? []).filter(
              (status) => !form.status_map.some((row) => row.external.toLowerCase() === status.toLowerCase())
            )}
            onPick={(value) => update('status_map', [...form.status_map, { external: value, status: 'open' }])}
          />
          <AsyncButton
            size="sm"
            variant="light"
            startContent={<Plus size={16} />}
            onPress={() => update('status_map', [...form.status_map, { external: '', status: 'open' }])}
          >
            {messages.addRow}
          </AsyncButton>
        </div>

        <div className="flex justify-end">
          <AsyncButton
            size="sm"
            color="primary"
            startContent={<Save size={16} />}
            isLoading={isSaving}
            isDisabled={!isDirty && !!connection?.id}
            onPress={() => onSave()}
          >
            {messages.save}
          </AsyncButton>
        </div>

        <Divider />
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">{messages.webhook}</h4>
          {connection?.webhook_url ? (
            <>
              <p className="text-xs text-default-500">{messages.webhookHint}</p>
              <Input
                size="sm"
                isReadOnly
                label={messages.webhookUrl}
                value={connection.webhook_url}
                endContent={
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    variant="light"
                    aria-label={messages.copy}
                    onPress={() => copy(connection.webhook_url)}
                  >
                    <Copy size={14} />
                  </AsyncButton>
                }
              />
              <Input
                size="sm"
                isReadOnly
                label={messages.webhookSecret}
                type={showSecret ? 'text' : 'password'}
                value={connection.webhook_secret ?? ''}
                endContent={
                  <div className="flex">
                    <AsyncButton
                      isIconOnly
                      size="sm"
                      variant="light"
                      aria-label={showSecret ? messages.hide : messages.show}
                      onPress={() => setShowSecret(!showSecret)}
                    >
                      {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                    </AsyncButton>
                    <AsyncButton
                      isIconOnly
                      size="sm"
                      variant="light"
                      aria-label={messages.copy}
                      onPress={() => copy(connection.webhook_secret)}
                    >
                      <Copy size={14} />
                    </AsyncButton>
                  </div>
                }
              />
              <AsyncButton
                size="sm"
                variant="light"
                color="warning"
                startContent={<RefreshCw size={14} />}
                onPress={() => setIsRegenerateOpen(true)}
              >
                {messages.regenerateSecret}
              </AsyncButton>
            </>
          ) : (
            <p className="text-xs text-default-500">{messages.saveFirstForWebhook}</p>
          )}
        </div>

        {connection?.id && (
          <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-default-500">{messages.lastPolledAt}</dt>
            <dd>
              {connection.last_polled_at ? dayjs(connection.last_polled_at).format('YYYY/MM/DD HH:mm') : messages.never}
            </dd>
          </dl>
        )}
        {connection?.last_error && (
          <Alert
            color="danger"
            title={`${messages.lastError}${connection.last_error_at ? ` (${dayjs(connection.last_error_at).format('YYYY/MM/DD HH:mm')})` : ''}`}
            description={connection.last_error}
          />
        )}
      </CardBody>

      <DeleteConfirmDialog
        isOpen={isRegenerateOpen}
        onCancel={() => setIsRegenerateOpen(false)}
        onConfirm={() => {
          setIsRegenerateOpen(false);
          void onSave({ regenerate_webhook_secret: true });
        }}
        closeText={messages.cancel}
        confirmText={messages.regenerateSecretConfirm}
        deleteText={messages.regenerateSecret}
      />
    </Card>
  );
}
