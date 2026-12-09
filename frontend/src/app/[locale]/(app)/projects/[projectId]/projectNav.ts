export type NavKey = 'home' | 'cases' | 'runs' | 'sessions' | 'bugs' | 'reports' | 'members' | 'settings';

/** Segmen URL tiap menu project (`/projects/{id}/{segmen}`). */
export const NAV_PATHS: Record<NavKey, string> = {
  home: 'home',
  cases: 'folders',
  runs: 'runs',
  sessions: 'sessions',
  bugs: 'bugs',
  reports: 'reports',
  members: 'members',
  settings: 'settings',
};

/** Menu project aktif dari path tanpa locale (`/projects/1/runs/3` -> `runs`). */
export function navKeyFromPath(pathname: string): NavKey {
  const segment = pathname.split('/')[3] ?? 'home';
  const entry = (Object.entries(NAV_PATHS) as [NavKey, string][]).find(([, path]) => path === segment);
  return entry ? entry[0] : 'home';
}
