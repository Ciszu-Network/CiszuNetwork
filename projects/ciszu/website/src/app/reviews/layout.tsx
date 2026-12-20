import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/reviews' },
  title: "Ciszu Network | REVIEWS",
  description: "Rese?as y valoraciones de la comunidad sobre Ciszu Network.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function ReviewsLayout({ children }: { children: ReactNode }) {
  return children;
}
