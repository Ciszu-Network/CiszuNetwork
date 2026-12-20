import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/contact' },
  title: "Ciszu Network | CONTACT",
  description: "Contacta con Ciszu Network: soporte, colaboraciones, prensa y consultas generales.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
