import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/support' },
  title: "CiszuBot | SUPPORT",
  description: "Soporte y ayuda de CiszuBot.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function SupportLayout({ children }: { children: ReactNode }) {
  return children;
}
