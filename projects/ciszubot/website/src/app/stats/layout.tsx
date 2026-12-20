import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/stats' },
  title: "CiszuBot | STATS",
  description: "Estad?sticas de uso y actividad de CiszuBot.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function StatsLayout({ children }: { children: ReactNode }) {
  return children;
}
