import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszunetwork' },
  title: 'Ciszu Network | PROJECTS — CISZU NETWORK',
  description: 'Ciszu Network: compañía de innovación digital con desarrollo web, cloud y UI/UX.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszuNetworkLayout({ children }: { children: React.ReactNode }) {
  return children;
}