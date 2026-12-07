'use client';
import { useState } from 'react';
import { Card, CardBody, CardHeader, Divider, Switch, addToast } from '@heroui/react';
import { Bug } from 'lucide-react';
import { updateProject } from '@/lib/api/projects';
import { isApiError } from '@/lib/api/client';
import { logError } from '@/utils/errorHandler';
import type { ProjectType } from '@/types/project';
import type { AutoBugMessages } from '@/types/settings';

type Props = {
  project: ProjectType;
  messages: AutoBugMessages;
  onUpdated: (project: ProjectType) => void;
};

/** Toggle "buat bug otomatis saat Failed" per project (Manager). */
export default function AutoBugSettings({ project, messages, onUpdated }: Props) {
  const [isSaving, setIsSaving] = useState(false);

  const save = async (enabled: boolean) => {
    setIsSaving(true);
    try {
      onUpdated(await updateProject(project.id, { settings: { auto_create_bugs_on_fail: enabled } }));
      addToast({ title: messages.saved, color: 'success' });
    } catch (error: unknown) {
      logError('Error updating auto bug setting', error);
      addToast({
        title: messages.failedToSave,
        color: 'danger',
        description: isApiError(error) ? error.message : undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card shadow="none" className="border-1 border-divider">
      <CardHeader>
        <h3 className="font-bold flex items-center gap-2">
          <Bug size={18} />
          {messages.autoBugTitle}
        </h3>
      </CardHeader>
      <Divider />
      <CardBody className="gap-2">
        <Switch
          size="sm"
          isSelected={project.settings?.auto_create_bugs_on_fail ?? false}
          isDisabled={isSaving}
          onValueChange={save}
        >
          {messages.autoBugLabel}
        </Switch>
        <p className="text-sm text-default-500">{messages.autoBugHint}</p>
      </CardBody>
    </Card>
  );
}
