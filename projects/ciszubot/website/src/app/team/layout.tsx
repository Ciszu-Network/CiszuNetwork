import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/team' },
  title: 'CiszuBot | TEAM',
  description:
    'Equipo detrás de CiszuBot: quién lo crea, qué roles existen y cómo colaborar en Ciszu Network.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function TeamLayout({ children }: { children: React.ReactNode }) {
  return children;
}
