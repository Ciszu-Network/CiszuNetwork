import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszumods' },
  title: 'Ciszu Network | PROJECTS — CISZUMODS',
  description:
    'CiszuMods: mods y plugins oficiales de Ciszu Network. DaVinci Plugins con Ciszu DRSV, el visualizador musical GPU para DaVinci Resolve y Fusion.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszuModsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
