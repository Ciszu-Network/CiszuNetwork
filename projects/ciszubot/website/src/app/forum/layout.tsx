import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/forum' },
  title: "CiszuBot | FORUM",
  description: "Foro de la comunidad de CiszuBot.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function ForumLayout({ children }: { children: ReactNode }) {
  return children;
}
