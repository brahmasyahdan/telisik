import { redirect } from 'next/navigation';
import LandingPage from './LandingPage';
import { PageType } from '@/types/base';
import Config from '@/config/config';

export default function Home({ params }: PageType) {
  if (!Config.isDemoSite) {
    redirect(`/${params.locale}/projects`);
  }

  return <LandingPage params={params} />;
}
