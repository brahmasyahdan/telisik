import { useTranslations } from 'next-intl';
import FoldersPane from './FoldersPane';
import ResizablePanes from '@/components/ResizablePane';

export default function FoldersLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { projectId: string; locale: string };
}) {
  const t = useTranslations('Folders');
  const messages = {
    folder: t('folder'),
    newFolder: t('new_folder'),
    editFolder: t('edit_folder'),
    deleteFolder: t('delete_folder'),
    duplicateFolder: t('duplicate_folder'),
    folderDuplicated: t('folder_duplicated'),
    folderName: t('folder_name'),
    folderDetail: t('folder_detail'),
    close: t('close'),
    create: t('create'),
    update: t('update'),
    pleaseEnter: t('please_enter'),
    delete: t('delete'),
    areYouSure: t('are_you_sure'),
  };

  return (
    <ResizablePanes
      minLeftWidth={15}
      minRightWidth={40}
      defaultLeftWidth={20}
      mobileDetailPattern={String.raw`(?<=/cases)/\d+$`}
      mobileBackLabel={t('back_to_cases')}
      mobileStackIdle
      leftPane={<FoldersPane projectId={params.projectId} messages={messages} locale={params.locale} />}
      rightPane={children}
    />
  );
}
