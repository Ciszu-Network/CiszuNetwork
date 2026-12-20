import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/downloads' },
  title: 'Ciszuko Antony | DOWNLOADS',
  description: 'Download and install Ciszuko Antony as a desktop app (PDWA): what it is and installation steps.',
}, { site: 'ciszukoantony', siteName: 'Ciszuko Antony' });

export default function DownloadsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
