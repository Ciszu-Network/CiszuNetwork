import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/commands' },
  title: 'CiszuBot | COMMANDS',
  description:
    'Todos los comandos de CiszuBot con descripción, uso y aliases. Diversión, información, social y utilidad.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function CommandsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
