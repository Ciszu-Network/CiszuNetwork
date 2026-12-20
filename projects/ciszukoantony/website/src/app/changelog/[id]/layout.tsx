import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import { metadataForPath, SITE_NAME } from '@/lib/page-metadata';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const base = metadataForPath('/changelog');
  return withPageOpenGraph(
    { ...base, alternates: { canonical: `/changelog/${id}` } },
    { site: 'ciszukoantony', siteName: SITE_NAME },
  );
}

export default function ChangelogDetailLayout({ children }: { children: ReactNode }) {
  return children;
}
