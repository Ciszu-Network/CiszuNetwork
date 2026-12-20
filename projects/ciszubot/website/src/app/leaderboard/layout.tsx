import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/leaderboard' },
  title: "CiszuBot | LEADERBOARD",
  description: "Leaderboard p?blico de niveles de CiszuBot por servidor.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function LeaderboardLayout({ children }: { children: ReactNode }) {
  return children;
}
