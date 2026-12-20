import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/policy' },
  title: 'Ciszuko Antony | POLICY',
  description:
    'Política de privacidad, datos, cookies y anuncios del portfolio de Ciszuko Antony: transparencia y compromiso con tu identidad digital.',
}, { site: 'ciszukoantony', siteName: 'Ciszuko Antony' });

export default function PolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
