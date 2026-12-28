import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszugames' },
  title: 'Ciszu Network | PROJECTS — CISZUGAMES',
  description: 'Ciszugames: MuzicMania como juego activo, archivo de experiencias Roblox (descontinuadas) y CiszuCraft, mods de Minecraft (descontinuados).',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszugamesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
