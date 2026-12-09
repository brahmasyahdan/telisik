'use client';
import { useState, useEffect } from 'react';
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, Tooltip } from '@heroui/react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  ChartColumnStacked,
  ClipboardList,
  FlaskConical,
  Bug,
  Compass,
  ChartLine,
  UserRound,
  Settings,
  Menu,
} from 'lucide-react';
import { NAV_PATHS, navKeyFromPath, type NavKey } from './projectNav';
import AsyncButton from '@/components/AsyncButton';
import { usePathname, useRouter } from '@/src/i18n/routing';
import useGetCurrentIds from '@/utils/useGetCurrentIds';
import { ProjectMessages } from '@/types/project';

export type Props = {
  messages: ProjectMessages;
  locale: string;
};

const ICON_STROKE_WIDTH = 1;
const ICON_SIZE = 26;
const TOGGLE_ICON_SIZE = 18;

export default function Sidebar({ messages, locale }: Props) {
  const { projectId } = useGetCurrentIds();
  const router = useRouter();
  const pathname = usePathname();
  const currentKey = navKeyFromPath(pathname);

  // Tablet: ringkas (ikon saja) agar konten mendapat ruang; desktop: lengkap.
  const [isSideBarOpen, setIsSideBarOpen] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  useEffect(() => {
    setIsSideBarOpen(window.matchMedia('(min-width: 1024px)').matches);
  }, []);

  const go = (key: NavKey) => {
    setIsDrawerOpen(false);
    router.push(`/projects/${projectId}/${NAV_PATHS[key]}`, { locale });
  };

  const tabItems: { key: NavKey; text: string; icon: React.ReactNode }[] = [
    { key: 'home', text: messages.home, icon: <ChartColumnStacked strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
    {
      key: 'cases',
      text: messages.testCases,
      icon: <ClipboardList strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} />,
    },
    { key: 'runs', text: messages.testRuns, icon: <FlaskConical strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
    { key: 'sessions', text: messages.sessions, icon: <Compass strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
    { key: 'bugs', text: messages.bugs, icon: <Bug strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
    { key: 'reports', text: messages.reports, icon: <ChartLine strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
    { key: 'members', text: messages.members, icon: <UserRound strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
    { key: 'settings', text: messages.settings, icon: <Settings strokeWidth={ICON_STROKE_WIDTH} size={ICON_SIZE} /> },
  ];
  const current = tabItems.find((item) => item.key === currentKey);

  return (
    <>
      {/* Mobile: bilah dengan nama menu aktif; tombol membuka drawer navigasi. */}
      <div className="md:hidden flex items-center gap-2 border-b-1 dark:border-neutral-700 px-2 py-1">
        <AsyncButton
          isIconOnly
          variant="light"
          aria-label={messages.menu}
          aria-expanded={isDrawerOpen}
          onPress={() => setIsDrawerOpen(true)}
        >
          <Menu size={20} />
        </AsyncButton>
        <span className="font-semibold text-sm">{current?.text}</span>
      </div>
      <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} placement="left" size="xs">
        <DrawerContent>
          <DrawerHeader>{messages.menu}</DrawerHeader>
          <DrawerBody className="px-2">
            <nav aria-label={messages.menu}>
              {tabItems.map((item) => (
                <AsyncButton
                  key={item.key}
                  size="lg"
                  variant={item.key === currentKey ? 'flat' : 'light'}
                  aria-current={item.key === currentKey ? 'page' : undefined}
                  startContent={item.icon}
                  className="w-full justify-start"
                  onPress={() => go(item.key)}
                >
                  {item.text}
                </AsyncButton>
              ))}
            </nav>
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <div className="hidden md:block shrink-0 border-r-1 dark:border-neutral-700">
        <div className="w-full flex justify-end">
          <Tooltip content={messages.toggleSidebar} placement="right">
            <AsyncButton
              size="lg"
              isIconOnly
              variant="light"
              aria-label={messages.toggleSidebar}
              onPress={() => setIsSideBarOpen(!isSideBarOpen)}
            >
              {isSideBarOpen ? (
                <PanelLeftClose strokeWidth={ICON_STROKE_WIDTH} size={TOGGLE_ICON_SIZE} />
              ) : (
                <PanelLeftOpen strokeWidth={ICON_STROKE_WIDTH} size={TOGGLE_ICON_SIZE} />
              )}
            </AsyncButton>
          </Tooltip>
        </div>

        <nav aria-label={messages.menu} className="border-t-1 dark:border-neutral-700">
          {tabItems.map((item) => (
            <div key={item.key}>
              <Tooltip hidden={isSideBarOpen} content={item.text} placement="right">
                <AsyncButton
                  size="lg"
                  isIconOnly={!isSideBarOpen}
                  startContent={item.icon}
                  isDisabled={item.key === currentKey}
                  aria-label={item.text}
                  variant="light"
                  className={isSideBarOpen ? 'w-full justify-start' : ''}
                  onPress={() => go(item.key)}
                >
                  {isSideBarOpen ? item.text : ''}
                </AsyncButton>
              </Tooltip>
            </div>
          ))}
        </nav>
      </div>
    </>
  );
}
