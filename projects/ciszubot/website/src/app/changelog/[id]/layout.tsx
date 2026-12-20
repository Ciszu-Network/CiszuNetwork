import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { withPageOpenGraph } from '@ciszunetwork/utils/seo';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return withPageOpenGraph(
    {
      alternates: { canonical: `/changelog/${id}` },
      title: 'Changelog | CiszuBot',
      description: 'Historial de cambios y novedades de CiszuBot.',
    },
    { site: 'ciszubot', siteName: 'CiszuBot' },
  );
}

export default function ChangelogDetailLayout({ children }: { children: ReactNode }) {
  return children;
}
