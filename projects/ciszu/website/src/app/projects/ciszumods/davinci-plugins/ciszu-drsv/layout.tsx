import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszumods/davinci-plugins/ciszu-drsv' },
  title: 'Ciszu Network | PROJECTS — CISZU DRSV',
  description:
    'Ciszu DRSV 2.3 — Ciszu DaVinci Resolve Sound Visualizator: visualizador musical GPU para DaVinci Resolve y Fusion con capas independientes, 10 tipos de visualización, círculo elástico irrompible, rotación opcional desactivable, fades in/out independientes, UI dinámica, fondo con bokeh, logo con máscara circular y aro animable, pulse con fusión y por elemento, viñeta, presets, audio automático de la timeline corregido y descarga.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszuDrsvLayout({ children }: { children: React.ReactNode }) {
  return children;
}
