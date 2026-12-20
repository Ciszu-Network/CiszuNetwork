import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/projects/ciszubot' },
  title: 'Ciszu Network | PROJECTS — CISZUBOT',
  description: 'CiszuBot: el bot inteligente de Discord del ecosistema. Moderación, música, juegos, economía y automatización.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CiszubotLayout({ children }: { children: React.ReactNode }) {
  return children;
}