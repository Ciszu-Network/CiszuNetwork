import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/stats' },
  title: "Ciszu Network | STATS",
  description: "Estad?sticas y estado de la infraestructura de Ciszu Network.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function StatsLayout({ children }: { children: ReactNode }) {
  return children;
}
