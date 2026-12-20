import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from "next";

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects' },
  title: 'Ciszu Network | PROJECTS',
  description:
    'Todos los proyectos de Ciszu Network: CiszuGamens, CiszuBot, MuzicMania, Ciszu Network y Ciszuko Antony. Comunidad, bots, juegos y desarrollo.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
