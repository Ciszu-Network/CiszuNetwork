import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/donate' },
  title: "CiszuBot | DONATE",
  description: "Apoya a CiszuBot y al ecosistema Ciszu Network.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function DonateLayout({ children }: { children: ReactNode }) {
  return children;
}
