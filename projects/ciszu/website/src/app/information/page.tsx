import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import InformationContent from './InformationContent';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/information' },
  title: 'Ciszu Network | INFORMATION',
  description:
    'Branding completo de Ciszu Network: identidad visual, colorología, iconografía, ecosistema tecnológico, misión, visión y todas las secciones del ecosistema.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function InformationPage() {
  return <InformationContent />;
}
