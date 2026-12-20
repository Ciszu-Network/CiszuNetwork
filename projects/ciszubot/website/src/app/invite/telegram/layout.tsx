import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/invite/telegram' },
  title: 'CiszuBot | TELEGRAM',
  description:
    'La invitación oficial de CiszuBot para Telegram estará disponible próximamente. Mientras tanto, úsalo en Discord.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function TelegramInviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
