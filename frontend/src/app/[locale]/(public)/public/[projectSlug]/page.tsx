import { redirect } from 'next/navigation';

export default function Page({ params }: { params: { locale: string; projectSlug: string } }) {
  redirect(`/${params.locale}/public/${encodeURIComponent(params.projectSlug)}/bugs`);
}
