import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import TeamContent from './TeamContent';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/team' },
  title: 'Ciszu Network | TEAM',
  description: 'Conoce al equipo de Ciszu Network y la visión de su fundador, Ciszuko Antony.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function TeamPage() {
  return <TeamContent />;
}
