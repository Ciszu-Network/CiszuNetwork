import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/faq' },
  title: 'Ciszuko Antony | FAQ',
  description:
    'Preguntas frecuentes sobre Ciszuko Antony, Ciszu Network, sus proyectos, certificados y formas de contacto.',
}, { site: 'ciszukoantony', siteName: 'Ciszuko Antony' });

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}
