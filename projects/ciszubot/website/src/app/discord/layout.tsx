import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Discord Invite | CiszuBot',
  description:
    'Invita a CiszuBot a tu servidor de Discord. También estamos preparando las versiones para Telegram y WhatsApp.',
  alternates: { canonical: '/discord' },
};

export default function DiscordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
