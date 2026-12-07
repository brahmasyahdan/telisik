'use client';
import { useState, useEffect, useContext } from 'react';
import { Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, addToast } from '@heroui/react';
import { Pencil, Trash } from 'lucide-react';
import ProjectTagsManager from './ProjectTagsManager';
import CaseTemplatesManager from './CaseTemplatesManager';
import JiraIntegrationSettings from './JiraIntegrationSettings';
import PublicBugPageSettings from './PublicBugPageSettings';
import AutoBugSettings from './AutoBugSettings';
import AsyncButton from '@/components/AsyncButton';
import type { JiraMessages } from '@/types/integration';
import type { BugSeverityMessages, BugStatusMessages } from '@/types/bug';
import type { TemplatesMessages } from '@/types/templates';
import { PublicPageMessages, AutoBugMessages, SettingsMessages } from '@/types/settings';
import { TokenContext } from '@/utils/TokenProvider';
import { deleteProject, fetchProject, updateProject } from '@/lib/api/projects';
import { ProjectDialogMessages, ProjectType } from '@/types/project';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { useRouter } from '@/src/i18n/routing';
import ProjectDialog from '@/components/ProjectDialog';
import { logError } from '@/utils/errorHandler';
import UserAvatar from '@/components/UserAvatar';

type Props = {
  projectId: string;
  messages: SettingsMessages;
  projectDialogMessages: ProjectDialogMessages;
  templatesMessages: TemplatesMessages;
  jiraMessages: JiraMessages;
  publicPageMessages: PublicPageMessages;
  autoBugMessages: AutoBugMessages;
  severityMessages: BugSeverityMessages;
  statusMessages: BugStatusMessages;
  locale: string;
};

export default function SettingsPage({
  projectId,
  messages,
  projectDialogMessages,
  templatesMessages,
  jiraMessages,
  publicPageMessages,
  autoBugMessages,
  severityMessages,
  statusMessages,
  locale,
}: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const router = useRouter();
  const [project, setProject] = useState<ProjectType | null>(null);
  const numericProjectId = Number(projectId);
  const canEdit = context.isAdmin() || context.isProjectManager(numericProjectId);
  const canDelete = context.isAdmin() || context.isProjectOwner(numericProjectId);

  useEffect(() => {
    async function fetchDataEffect() {
      if (!isSignedIn) {
        return;
      }

      try {
        setProject(await fetchProject(numericProjectId));
      } catch (error: unknown) {
        logError('Error fetching project data:', error);
      }
    }

    fetchDataEffect();
  }, [isSignedIn, numericProjectId]);

  // project dialog
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const onSubmit = async (name: string, description: string, isPublic: boolean) => {
    try {
      setProject(await updateProject(numericProjectId, { name, description, is_public: isPublic }));
      setIsProjectDialogOpen(false);
    } catch (error: unknown) {
      logError('Error updating project', error);
      addToast({ title: 'Error', color: 'danger', description: String(error) });
    }
  };

  // delete confirm dialog
  const [isDeleteConfirmDialogOpen, setIsDeleteConfirmDialogOpen] = useState(false);
  const onConfirm = async () => {
    try {
      await deleteProject(numericProjectId);
      setIsDeleteConfirmDialogOpen(false);
      context.refreshProjectRoles();
      router.push(`/projects/`, { locale: locale });
    } catch (error: unknown) {
      logError('Error deleting project', error);
    }
  };

  return (
    <div className="container mx-auto max-w-3xl pt-6 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex flex-wrap gap-2 items-center justify-between">
        <h3 className="font-bold">{messages.projectManagement}</h3>
        <div className="flex gap-2">
          <AsyncButton
            startContent={<Trash size={16} />}
            size="sm"
            color="danger"
            isDisabled={!canDelete}
            onPress={() => setIsDeleteConfirmDialogOpen(true)}
          >
            {messages.deleteProject}
          </AsyncButton>
          <AsyncButton
            startContent={<Pencil size={16} />}
            size="sm"
            color="primary"
            isDisabled={!canEdit || !project}
            onPress={() => setIsProjectDialogOpen(true)}
          >
            {messages.editProject}
          </AsyncButton>
        </div>
      </div>

      <div className="w-full p-3">
        <Table hideHeader aria-label="Project settings">
          <TableHeader>
            <TableColumn>key</TableColumn>
            <TableColumn>value</TableColumn>
          </TableHeader>
          <TableBody>
            <TableRow key="project-name">
              <TableCell>{messages.projectName}</TableCell>
              <TableCell>{project?.name}</TableCell>
            </TableRow>
            <TableRow key="project-detail">
              <TableCell>{messages.projectDetail}</TableCell>
              <TableCell className="whitespace-pre-wrap">{project?.description}</TableCell>
            </TableRow>
            <TableRow key="project-owner">
              <TableCell>{messages.projectOwner}</TableCell>
              <TableCell>
                <div className="flex gap-2 items-center">
                  <UserAvatar size={24} username={project?.owner?.name} avatarUrl={project?.owner?.avatar_url} />
                  <p>{project?.owner?.name}</p>
                </div>
              </TableCell>
            </TableRow>
            <TableRow key="project-publicity">
              <TableCell>{messages.publicity}</TableCell>
              <TableCell>{project?.is_public ? messages.public : messages.private}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div className="w-full p-3 flex items-center justify-between">
        <h3 className="font-bold">{messages.tagManagement}</h3>
      </div>

      <div className="w-full p-3">
        <ProjectTagsManager projectId={projectId} messages={messages} />
      </div>

      <div className="w-full p-3">
        <CaseTemplatesManager projectId={projectId} messages={templatesMessages} />
      </div>

      {canEdit && project && (
        <div id="public-page" className="w-full p-3 scroll-mt-20">
          <PublicBugPageSettings
            project={project}
            locale={locale}
            messages={publicPageMessages}
            copyText={jiraMessages.copy}
            onUpdated={setProject}
          />
        </div>
      )}

      {canEdit && project && (
        <div id="auto-bugs" className="w-full p-3 scroll-mt-20">
          <AutoBugSettings project={project} messages={autoBugMessages} onUpdated={setProject} />
        </div>
      )}

      {canEdit && (
        <div id="jira" className="w-full p-3 scroll-mt-20">
          <JiraIntegrationSettings
            projectId={numericProjectId}
            messages={jiraMessages}
            severityMessages={severityMessages}
            statusMessages={statusMessages}
          />
        </div>
      )}

      <ProjectDialog
        isOpen={isProjectDialogOpen}
        editingProject={project}
        onCancel={() => setIsProjectDialogOpen(false)}
        onSubmit={onSubmit}
        projectDialogMessages={projectDialogMessages}
      />

      <DeleteConfirmDialog
        isOpen={isDeleteConfirmDialogOpen}
        onCancel={() => setIsDeleteConfirmDialogOpen(false)}
        onConfirm={onConfirm}
        closeText={messages.close}
        confirmText={messages.areYouSure}
        deleteText={messages.delete}
      />
    </div>
  );
}
