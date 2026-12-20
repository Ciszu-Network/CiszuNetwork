import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/invite/whatsapp' },
  title: 'CiszuBot | WHATSAPP',
  description:
    'La invitación oficial de CiszuBot para WhatsApp estará disponible próximamente. Mientras tanto, úsalo en Discord.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function WhatsAppInviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
