import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/contact' },
  title: "CiszuBot | CONTACT",
  description: "Contacta con el equipo de CiszuBot.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
