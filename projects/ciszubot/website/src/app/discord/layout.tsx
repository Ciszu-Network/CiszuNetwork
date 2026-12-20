import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  title: 'Discord Invite | CiszuBot',
  description:
    'Invita a CiszuBot a tu servidor de Discord. También estamos preparando las versiones para Telegram y WhatsApp.',
  alternates: { canonical: '/discord' },
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function DiscordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
