import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/fddp2026' },
  title: 'Feliz Día del Padre 2026 💙',
  robots: { index: false, follow: false },
}, { site: 'muzicmania', siteName: 'MuzicMania' });

export default function FddpLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}