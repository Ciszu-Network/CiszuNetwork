import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/documentation' },
  title: "CiszuBot | DOCUMENTATION",
  description: "Documentaci?n oficial de CiszuBot.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function DocumentationLayout({ children }: { children: ReactNode }) {
  return children;
}
