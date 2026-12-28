import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszugames/muzicmania' },
  title: 'Ciszu Network | PROJECTS — MUZICMANIA',
  description: 'MuzicMania, el juego de ritmo definitivo desarrollado por Ciszu Network.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function MuzicManiaLayout({ children }: { children: React.ReactNode }) {
  return children;
}