import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszugames/muzicmania' },
  title: 'Ciszu Network | PROJECTS — CISZUGAMES · MUZICMANIA',
  description: 'MuzicMania, el juego de ritmo definitivo desarrollado por Ciszu Network, ahora dentro de Ciszugames.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszugamesMuzicManiaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
