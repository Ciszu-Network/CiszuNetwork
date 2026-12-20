import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/terms' },
  title: 'CiszuBot | TERMS',
  description: 'Términos de servicio de CiszuBot, el bot multisocial de Ciszu Network (Discord, Telegram y WhatsApp).',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
