import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/documentation' },
  title: "Ciszu Network | DOCUMENTATION",
  description: "Documentaci?n oficial de Ciszu Network y su ecosistema.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function DocumentationLayout({ children }: { children: ReactNode }) {
  return children;
}
