import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszukoantony' },
  title: 'Ciszu Network | PROJECTS — CISZUKO ANTONY',
  description: 'Proyecto artístico de Ciszuko Antony: contenido gaming, música y tecnología.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszukoAntonyLayout({ children }: { children: React.ReactNode }) {
  return children;
}