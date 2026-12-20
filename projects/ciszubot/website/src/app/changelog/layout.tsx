import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/changelog' },
  title: "CiszuBot | CHANGELOG",
  description: "Historial de cambios y novedades de CiszuBot.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function ChangelogLayout({ children }: { children: ReactNode }) {
  return children;
}
