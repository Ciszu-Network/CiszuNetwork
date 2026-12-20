import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszugamens' },
  title: 'Ciszu Network | PROJECTS — CISZUGAMENS',
  description: 'Ciszugamens: el servidor de la comunidad de Ciszu Network en Discord, WhatsApp y Telegram. Torneos, salas multijuego y comunidad hispanohablante.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszugamensLayout({ children }: { children: React.ReactNode }) {
  return children;
}