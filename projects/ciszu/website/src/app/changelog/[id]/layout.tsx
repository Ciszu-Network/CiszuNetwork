import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { withPageOpenGraph } from '@ciszunetwork/utils/seo';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return withPageOpenGraph(
    {
      alternates: { canonical: `/changelog/${id}` },
      title: 'Changelog | Ciszu Network',
      description: 'Historial de cambios y novedades de Ciszu Network.',
    },
    { site: 'ciszunetwork', siteName: 'Ciszu Network' },
  );
}

export default function ChangelogDetailLayout({ children }: { children: ReactNode }) {
  return children;
}
