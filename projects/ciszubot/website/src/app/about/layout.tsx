import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/about' },
  title: 'CiszuBot | ABOUT',
  description:
    'Acerca de CiszuBot: qué es, cómo funciona, su stack técnico y cómo empezar a usarlo.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
