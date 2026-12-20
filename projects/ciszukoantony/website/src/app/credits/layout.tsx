import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/credits' },
  title: 'Ciszuko Antony | CREDITS',
  description:
    'Créditos del portfolio de Ciszuko Antony: autoría y dirección, tecnologías base y proyectos del ecosistema Ciszu Network.',
}, { site: 'ciszukoantony', siteName: 'Ciszuko Antony' });

export default function CreditsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
