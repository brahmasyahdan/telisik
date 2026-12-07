'use client';
import { useState, useEffect, useContext } from 'react';
import { Button, Card, CardHeader, CardFooter } from '@heroui/react';
import { ArrowRight, Settings } from 'lucide-react';
import { Link, NextUiLinkClasses } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { fetchProjects } from '@/lib/api/projects';
import { ProjectType } from '@/types/project';
import PublicityChip from '@/components/PublicityChip';
import UserAvatar from '@/components/UserAvatar';
import { LocaleCodeType } from '@/types/locale';
import { logError } from '@/utils/errorHandler';

type AccountPageMessages = {
  yourProjects: string;
  public: string;
  private: string;
  notOwnAnyProjects: string;
  findProjects: string;
  profileSettings: string;
};

type Props = {
  messages: AccountPageMessages;
  locale: LocaleCodeType;
};

export default function AccountPage({ messages, locale }: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const [myProjects, setMyProjects] = useState<ProjectType[]>([]);

  useEffect(() => {
    async function fetchDataEffect() {
      if (!isSignedIn) {
        return;
      }

      try {
        const res = await fetchProjects({ scope: 'mine', per_page: 100 });
        setMyProjects(res.data);
      } catch (error: unknown) {
        logError('Error fetching data:', error);
      }
    }

    fetchDataEffect();
  }, [isSignedIn]);

  return (
    <>
      {isSignedIn && (
        <div className="container mx-auto max-w-3xl pt-6 px-4 sm:px-6 flex-grow">
          <div className="w-full p-3 flex items-center justify-between">
            <Card className="w-full max-w-[600px]">
              <CardHeader className="flex flex-wrap gap-4 justify-between">
                <div className="flex min-w-0 gap-4">
                  <UserAvatar
                    size={48}
                    username={context.token?.user?.name}
                    avatarUrl={context.token?.user?.avatar_url}
                  />
                  <div className="flex min-w-0 flex-col">
                    <p className="text-xl font-bold break-words">{context.token?.user?.name}</p>
                    <p className="text-lg text-default-500 break-all">{context.token?.user?.email}</p>
                  </div>
                </div>
                <Button
                  as={Link}
                  href="/account/settings"
                  locale={locale}
                  variant="flat"
                  size="sm"
                  startContent={<Settings size={16} />}
                >
                  {messages.profileSettings}
                </Button>
              </CardHeader>
            </Card>
          </div>

          <div className="w-full p-3">
            <h3 className="font-bold mb-2">{messages.yourProjects}</h3>
            {myProjects.length > 0 ? (
              myProjects.map((myProject, myProjectsIndex) => {
                return (
                  <Card key={myProject.id} className={`w-full max-w-[600px] ${myProjectsIndex !== 0 ? 'mt-2' : ''}`}>
                    <CardHeader className="flex gap-6 pb-0">
                      <Link href={`/projects/${myProject.id}/home`} locale={locale} className={NextUiLinkClasses}>
                        {myProject.name}
                      </Link>
                    </CardHeader>
                    <CardFooter className="justify-between pt-0">
                      <p className="text-small text-default-500">{myProject.description}</p>
                      <PublicityChip
                        isPublic={myProject.is_public}
                        publicText={messages.public}
                        privateText={messages.private}
                      />
                    </CardFooter>
                  </Card>
                );
              })
            ) : (
              <>
                <span className="text-default-500 me-2">{messages.notOwnAnyProjects}</span>
                <Button
                  as={Link}
                  href={`/projects/`}
                  locale={locale}
                  variant="flat"
                  size="sm"
                  endContent={<ArrowRight size={12} />}
                >
                  {messages.findProjects}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
