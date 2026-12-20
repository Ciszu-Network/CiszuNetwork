import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/changelog' },
  title: "Ciszu Network | CHANGELOG",
  description: "Historial de cambios y novedades de Ciszu Network.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function ChangelogLayout({ children }: { children: ReactNode }) {
  return children;
}
