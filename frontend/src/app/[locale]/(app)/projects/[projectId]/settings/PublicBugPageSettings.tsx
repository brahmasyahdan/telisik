'use client';
import { useState } from 'react';
import { Button, Card, CardBody, CardHeader, Divider, Input, Switch, addToast } from '@heroui/react';
import { Copy, ExternalLink, Globe } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { updateProject } from '@/lib/api/projects';
import { isApiError } from '@/lib/api/client';
import { logError } from '@/utils/errorHandler';
import type { ProjectType } from '@/types/project';
import type { PublicPageMessages } from '@/types/settings';

type Props = {
  project: ProjectType;
  locale: string;
  messages: PublicPageMessages;
  copyText: string;
  onUpdated: (project: ProjectType) => void;
};

/** Toggle halaman bug publik per project (Manager). */
export default function PublicBugPageSettings({ project, locale, messages, copyText, onUpdated }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const publicPath = `/${locale}/public/${project.slug}/bugs`;
  const publicUrl = typeof window === 'undefined' ? publicPath : `${window.location.origin}${publicPath}`;

  const save = async (patch: { public_bugs_enabled?: boolean; public_bugs_noindex?: boolean }) => {
    setIsSaving(true);
    try {
      onUpdated(await updateProject(project.id, patch));
      addToast({ title: messages.saved, color: 'success' });
    } catch (error: unknown) {
      logError('Error updating public page settings', error);
      addToast({
        title: messages.failedToSave,
        color: 'danger',
        description: isApiError(error) ? error.message : undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
    } catch (error: unknown) {
      logError('Clipboard error', error);
    }
  };

  return (
    <Card shadow="none" className="border-1 border-divider">
      <CardHeader className="flex flex-col items-start gap-1">
        <h3 className="font-bold flex items-center gap-2">
          <Globe size={18} />
          {messages.publicBugPage}
        </h3>
        <p className="text-sm text-default-500">{messages.publicBugPageHint}</p>
      </CardHeader>
      <Divider />
      <CardBody className="space-y-3">
        <Switch
          size="sm"
          isDisabled={isSaving}
          isSelected={project.public_bugs_enabled}
          onValueChange={(value) => save({ public_bugs_enabled: value })}
        >
          {messages.enablePublicBugPage}
        </Switch>
        <Switch
          size="sm"
          isDisabled={isSaving}
          isSelected={project.public_bugs_noindex}
          onValueChange={(value) => save({ public_bugs_noindex: value })}
        >
          {messages.publicBugsNoindex}
        </Switch>
        {project.public_bugs_enabled && (
          <Input
            size="sm"
            isReadOnly
            label={messages.publicPageUrl}
            value={publicUrl}
            endContent={
              <div className="flex">
                <AsyncButton isIconOnly size="sm" variant="light" aria-label={copyText} onPress={copy}>
                  <Copy size={14} />
                </AsyncButton>
                <Button
                  isIconOnly
                  size="sm"
                  variant="light"
                  aria-label={messages.openPublicPage}
                  as="a"
                  href={publicPath}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={14} />
                </Button>
              </div>
            }
          />
        )}
      </CardBody>
    </Card>
  );
}
