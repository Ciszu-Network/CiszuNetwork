import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/help' },
  title: 'CiszuBot | HELP',
  description:
    'Centro de ayuda de CiszuBot: invitar el bot, comandos, permisos, música, economía, moderación y solución de problemas.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return children;
}
