import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/explore' },
  title: 'CiszuBot | EXPLORE',
  description:
    'Todas las plataformas oficiales de CiszuBot y Ciszu Network (Top.gg, Discord Bot List, Disboard y Ciszugamens): vota, deja tu reseña, únete a la comunidad y copia los widgets de estado.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
