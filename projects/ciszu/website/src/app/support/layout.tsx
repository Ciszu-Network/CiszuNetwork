import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/support' },
  title: "Ciszu Network | SUPPORT",
  description: "Soporte y ayuda de Ciszu Network.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function SupportLayout({ children }: { children: ReactNode }) {
  return children;
}
