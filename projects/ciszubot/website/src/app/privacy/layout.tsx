import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/privacy' },
  title: 'CiszuBot | PRIVACY',
  description: 'Política de privacidad de CiszuBot, el bot multisocial de Ciszu Network (Discord, Telegram y WhatsApp).',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
