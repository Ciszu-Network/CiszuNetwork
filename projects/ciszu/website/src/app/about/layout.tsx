import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from "next";

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/about' },
  title: 'Ciszu Network | ABOUT',
  description: 'Conoce a Ciszu Network: nuestra misión, visión y compañía de innovación digital.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
