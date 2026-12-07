'use client';
import { useState } from 'react';
import { Input, addToast } from '@heroui/react';
import RunCaseStatus from '../../RunCaseStatus';
import { emitRunCaseUpdated } from '../../runEditorState';
import AsyncButton from '@/components/AsyncButton';
import RichTextEditor from '@/components/RichTextEditor';
import { recordResult, type ApiRecordedResult } from '@/lib/api/runs';
import { isApiError } from '@/lib/api/client';
import { testRunCaseStatus } from '@/config/selection';
import { logError } from '@/utils/errorHandler';
import type { ApiTestRunCase, RunCaseStatusUid } from '@/types/api';
import type { RunDetailMessages } from '@/types/run';
import type { TestRunCaseStatusMessages } from '@/types/status';

type Props = {
  runCase: ApiTestRunCase;
  isDisabled: boolean;
  messages: RunDetailMessages;
  statusMessages: TestRunCaseStatusMessages;
  onRecorded: (result: ApiRecordedResult) => void;
};

/** Form eksekusi: pilih status, durasi opsional, catatan opsional. */
export default function RecordResultForm({ runCase, isDisabled, messages, statusMessages, onRecorded }: Props) {
  const [status, setStatus] = useState<RunCaseStatusUid>(runCase.status === 'untested' ? 'passed' : runCase.status);
  const [duration, setDuration] = useState('');
  const [note, setNote] = useState('');
  const [editorKey, setEditorKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async () => {
    setIsSaving(true);
    try {
      const result = await recordResult(runCase.id, {
        status,
        duration_seconds: duration === '' ? null : Number(duration),
        note: note || null,
      });
      onRecorded(result);
      emitRunCaseUpdated({ runCaseId: runCase.id, status: result.status });
      setDuration('');
      setNote('');
      setEditorKey((k) => k + 1);
      addToast({ title: 'Success', color: 'success', description: messages.resultRecorded });
    } catch (error: unknown) {
      logError('Error recording result', error);
      addToast({
        title: 'Error',
        color: 'danger',
        description: isApiError(error) ? error.message : messages.failedToSave,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section aria-label={messages.recordResult} className="rounded-small border-1 dark:border-neutral-700 p-3">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-bold">{messages.recordResult}</h4>
        <span className="flex items-center gap-1 text-sm text-default-500">
          <RunCaseStatus uid={runCase.status} />
          {statusMessages[runCase.status]}
        </span>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={messages.status}>
        {testRunCaseStatus
          .filter((s) => s.uid !== 'untested')
          .map((s) => (
            <AsyncButton
              key={s.uid}
              size="sm"
              role="radio"
              aria-checked={status === s.uid}
              variant={status === s.uid ? 'solid' : 'bordered'}
              color={status === s.uid ? s.color : 'default'}
              isDisabled={isDisabled}
              startContent={status === s.uid ? null : <RunCaseStatus uid={s.uid} />}
              onPress={() => setStatus(s.uid)}
            >
              {statusMessages[s.uid]}
            </AsyncButton>
          ))}
      </div>
      <Input
        size="sm"
        type="number"
        min={0}
        variant="bordered"
        className="mt-3 max-w-48"
        label={messages.durationSeconds}
        isDisabled={isDisabled}
        value={duration}
        onValueChange={setDuration}
      />
      <div className="mt-3">
        <RichTextEditor
          key={editorKey}
          label={messages.note}
          value={note}
          isDisabled={isDisabled}
          onChange={setNote}
          minHeightClass="min-h-20"
        />
      </div>
      <div className="flex justify-end mt-3">
        <AsyncButton size="sm" color="primary" isDisabled={isDisabled} isLoading={isSaving} onPress={submit}>
          {messages.submit}
        </AsyncButton>
      </div>
    </section>
  );
}
