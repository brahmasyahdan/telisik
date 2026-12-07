'use client';
import { useEffect, useState, useContext } from 'react';
import { Plus } from 'lucide-react';
import ProjectsTable from './ProjectsTable';
import AsyncButton from '@/components/AsyncButton';
import { TokenContext } from '@/utils/TokenProvider';
import { ProjectDialogMessages, ProjectType, ProjectsMessages } from '@/types/project';
import ProjectDialog from '@/components/ProjectDialog';
import { fetchProjects, createProject } from '@/lib/api/projects';
import { LocaleCodeType } from '@/types/locale';
import { logError } from '@/utils/errorHandler';

export type Props = {
  messages: ProjectsMessages;
  projectDialogMessages: ProjectDialogMessages;
  locale: LocaleCodeType;
};

export default function ProjectsPage({ messages, projectDialogMessages, locale }: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const [projects, setProjects] = useState<ProjectType[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchDataEffect() {
      if (!isSignedIn) {
        return;
      }
      try {
        const res = await fetchProjects({ scope: 'all', per_page: 100 });
        setProjects(res.data);
      } catch (error: unknown) {
        logError('Error fetching data:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchDataEffect();
  }, [isSignedIn]);

  // project dialog
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectType | null>(null);
  const openDialogForCreate = () => {
    setIsProjectDialogOpen(true);
    setEditingProject(null);
  };

  const closeDialog = () => {
    setIsProjectDialogOpen(false);
    setEditingProject(null);
  };

  const onSubmit = async (name: string, description: string, isPublic: boolean) => {
    try {
      const newProject = await createProject({ name, description, is_public: isPublic });
      setProjects([newProject, ...projects]);
      // refresh project roles
      context.refreshProjectRoles();
      closeDialog();
    } catch (error: unknown) {
      logError('Error creating project', error);
    }
  };

  return (
    <div className="container mx-auto max-w-3xl pt-16 px-4 sm:px-6 flex-grow">
      <div className="w-full p-3 flex items-center justify-between">
        <h3 className="font-bold">{messages.projectList}</h3>
        <div>
          <AsyncButton startContent={<Plus size={16} />} size="sm" color="primary" onPress={openDialogForCreate}>
            {messages.newProject}
          </AsyncButton>
        </div>
      </div>

      <ProjectsTable isLoading={isLoading} projects={projects} messages={messages} locale={locale} />

      <ProjectDialog
        isOpen={isProjectDialogOpen}
        editingProject={editingProject}
        onCancel={closeDialog}
        onSubmit={onSubmit}
        projectDialogMessages={projectDialogMessages}
      />
    </div>
  );
}
